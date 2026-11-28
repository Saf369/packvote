"use client";

import { useEffect, useRef, useState } from "react";

import type {
  RoomEvent,
  RoomOutboundMessage,
  RoomParticipant,
} from "@/lib/realtime/types";

export type TripRoomStatus = "connecting" | "connected" | "reconnecting" | "offline";

type ConnectionStatus = Exclude<TripRoomStatus, "offline"> | "idle";

const MAX_BACKOFF_MS = 15_000;

/** Opens an authorized trip room socket and reconnects with exponential backoff. */
export function useTripRoom(
  tripId: string | null,
  onEvent?: (event: RoomEvent) => void,
) {
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("idle");
  const [activeTripId, setActiveTripId] = useState<string | null>(null);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [lastEvent, setLastEvent] = useState<RoomEvent | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const retryRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onEventRef = useRef(onEvent);

  useEffect(() => {
    onEventRef.current = onEvent;
  }, [onEvent]);

  useEffect(() => {
    if (!tripId || typeof window === "undefined") return;

    let disposed = false;

    function connect() {
      if (disposed) return;

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const socket = new WebSocket(
        `${protocol}//${window.location.host}/api/trips/${encodeURIComponent(tripId!)}/room`,
      );
      socketRef.current = socket;

      socket.onopen = () => {
        if (disposed) return;
        setActiveTripId(tripId!);
        retryRef.current = 0;
        setConnectionStatus("connected");
        setParticipants([]);
        setLastEvent(null);
        pingRef.current = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: "ping" }));
          }
        }, 30_000);
      };

      socket.onmessage = (event) => {
        if (disposed) return;
        try {
          const message = JSON.parse(event.data) as RoomOutboundMessage;
          if (message.type === "presence") setParticipants(message.participants);
          if (message.type === "event") {
            setLastEvent(message.event);
            onEventRef.current?.(message.event);
          }
        } catch {
          // Ignore malformed frames; the next valid frame restores state.
        }
      };

      const scheduleReconnect = () => {
        if (pingRef.current) clearInterval(pingRef.current);
        pingRef.current = null;
        if (disposed || !tripId) return;

        const delay = Math.min(500 * 2 ** retryRef.current, MAX_BACKOFF_MS);
        retryRef.current += 1;
        setConnectionStatus("reconnecting");
        timerRef.current = setTimeout(connect, delay);
      };

      socket.onclose = scheduleReconnect;
      socket.onerror = () => socket.close();
    }

    connect();

    return () => {
      disposed = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      if (pingRef.current) clearInterval(pingRef.current);
      const socket = socketRef.current;
      if (socket) {
        socket.onclose = null;
        socket.onerror = null;
        socket.close();
      }
      socketRef.current = null;
    };
  }, [tripId]);

  const status: TripRoomStatus = !tripId
    ? "offline"
    : activeTripId !== tripId || connectionStatus === "idle"
      ? "connecting"
      : connectionStatus;

  return {
    status,
    participants: tripId ? participants : [],
    lastEvent: tripId ? lastEvent : null,
  };
}
