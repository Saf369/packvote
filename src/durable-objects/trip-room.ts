import { DurableObject } from "cloudflare:workers";

import type {
  RoomEvent,
  RoomOutboundMessage,
  RoomParticipant,
  RoomRole,
} from "@/lib/realtime/types";

const PRESENCE_TIMEOUT_MS = 2 * 60 * 1000;

/**
 * One TripRoom instance is created per trip via `TRIP_ROOM.getByName(tripId)`.
 * D1 remains the source of truth; this object only holds live sockets,
 * presence, and an event-id ledger used to suppress duplicate broadcasts.
 */
export class TripRoom extends DurableObject<CloudflareEnv> {
  private readonly connections = new Map<WebSocket, RoomParticipant>();

  constructor(ctx: DurableObjectState, env: CloudflareEnv) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_meta (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        )
      `);
      this.ctx.storage.sql.exec(`
        CREATE TABLE IF NOT EXISTS room_events (
          id TEXT PRIMARY KEY,
          type TEXT NOT NULL,
          trip_id TEXT NOT NULL,
          occurred_at TEXT NOT NULL
        )
      `);
    });
  }

  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected a WebSocket upgrade", { status: 400 });
    }

    const url = new URL(request.url);
    const tripIdFromPath = url.pathname.split("/").filter(Boolean)[1] ?? "";
    const tripId = request.headers.get("x-packvote-trip-id") ?? "";
    const userId = request.headers.get("x-packvote-user-id") ?? "";
    const role = request.headers.get("x-packvote-role") as RoomRole | null;
    const displayName = request.headers.get("x-packvote-display-name") ?? "Traveler";
    const participantId = request.headers.get("x-packvote-participant-id");

    if (!tripId || tripId !== tripIdFromPath || !userId) {
      return new Response("Invalid room authorization", { status: 403 });
    }
    if (role !== "organizer" && role !== "participant") {
      return new Response("Invalid room role", { status: 403 });
    }
    if (role === "participant" && !participantId) {
      return new Response("Participant identity is required", { status: 403 });
    }

    this.ctx.storage.sql.exec(
      "INSERT OR IGNORE INTO room_meta (key, value) VALUES ('trip_id', ?)",
      tripId,
    );
    const storedTripId = this.ctx.storage.sql
      .exec("SELECT value FROM room_meta WHERE key = 'trip_id'")
      .toArray()[0]?.value;
    if (storedTripId !== tripId) {
      return new Response("Room trip mismatch", { status: 403 });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    const connectionId = crypto.randomUUID();
    const joinedAt = new Date().toISOString();

    this.ctx.acceptWebSocket(server, [tripId, role]);
    this.connections.set(server, {
      connectionId,
      userId,
      participantId: participantId ?? null,
      displayName,
      role,
      joinedAt,
      lastSeenAt: joinedAt,
    });

    server.send(
      JSON.stringify({
        type: "presence",
        participants: this.participantListInternal(),
      } satisfies RoomOutboundMessage),
    );
    this.broadcastPresence();
    await this.ctx.storage.setAlarm(Date.now() + PRESENCE_TIMEOUT_MS);

    return new Response(null, { status: 101, webSocket: client });
  }

  override async webSocketMessage(socket: WebSocket, message: string | ArrayBuffer) {
    const participant = this.connections.get(socket);
    if (!participant) return;

    participant.lastSeenAt = new Date().toISOString();

    if (typeof message !== "string") return;
    try {
      const incoming = JSON.parse(message) as { type?: string };
      if (incoming.type === "ping") {
        socket.send(JSON.stringify({ type: "pong" } satisfies RoomOutboundMessage));
      } else if (incoming.type === "presence:request") {
        socket.send(
          JSON.stringify({
            type: "presence",
            participants: this.participantListInternal(),
          } satisfies RoomOutboundMessage),
        );
      }
    } catch {
      socket.send(
        JSON.stringify({
          type: "error",
          message: "Invalid message",
        } satisfies RoomOutboundMessage),
      );
    }
  }

  override async webSocketClose(socket: WebSocket) {
    this.connections.delete(socket);
    this.broadcastPresence();
  }

  override async webSocketError(socket: WebSocket) {
    this.connections.delete(socket);
    this.broadcastPresence();
  }

  override async alarm() {
    const now = Date.now();
    let removed = false;

    for (const [socket, participant] of this.connections.entries()) {
      if (now - Date.parse(participant.lastSeenAt) > PRESENCE_TIMEOUT_MS) {
        this.connections.delete(socket);
        socket.close(1000, "Presence timeout");
        removed = true;
      }
    }

    if (removed) this.broadcastPresence();
    if (this.connections.size > 0) {
      await this.ctx.storage.setAlarm(Date.now() + PRESENCE_TIMEOUT_MS);
    }
  }

  /** Publishes a persisted application event. Duplicate event ids are ignored. */
  async publish(event: RoomEvent) {
    const storedTripId = this.ctx.storage.sql
      .exec("SELECT value FROM room_meta WHERE key = 'trip_id'")
      .toArray()[0]?.value;
    if (!event.id || (storedTripId && event.tripId !== storedTripId)) {
      return { duplicate: false, accepted: false };
    }

    const existing = this.ctx.storage.sql
      .exec("SELECT id FROM room_events WHERE id = ?", event.id)
      .toArray();
    if (existing.length > 0) return { duplicate: true, accepted: false };

    this.ctx.storage.sql.exec(
      "INSERT INTO room_events (id, type, trip_id, occurred_at) VALUES (?, ?, ?, ?)",
      event.id,
      event.type,
      event.tripId,
      event.occurredAt,
    );

    this.broadcast({ type: "event", event } satisfies RoomOutboundMessage);
    return { duplicate: false, accepted: true };
  }

  async participantList() {
    return this.participantListInternal();
  }

  private participantListInternal(): RoomParticipant[] {
    return Array.from(this.connections.values()).map((participant) => ({ ...participant }));
  }

  private broadcastPresence() {
    this.broadcast({
      type: "presence",
      participants: this.participantListInternal(),
    } satisfies RoomOutboundMessage);
  }

  private broadcast(message: RoomOutboundMessage) {
    const serialized = JSON.stringify(message);
    for (const socket of this.connections.keys()) {
      try {
        socket.send(serialized);
      } catch {
        this.connections.delete(socket);
      }
    }
  }
}
