/**
 * Pure publish-state transitions shared by actions and tests. Accepts either
 * the DTO shape `{ publishedAt, publishedBy, version }` or the organizer trip
 * shape `{ shortlistPublishedAt, shortlistPublishedBy, shortlistVersion }`.
 */
export function nextShortlistState(current, { action, userId, now }) {
  const version = Math.max(
    0,
    Number(current?.version ?? current?.shortlistVersion ?? 0),
  );
  const publishedAt =
    current?.publishedAt ?? current?.shortlistPublishedAt ?? null;
  const publishedBy =
    current?.publishedBy ?? current?.shortlistPublishedBy ?? null;

  if (action === "publish") {
    return {
      publishedAt: now,
      publishedBy: userId,
      version: version + 1,
      published: true,
      eventType: publishedAt ? "shortlist_updated" : "shortlist_published",
    };
  }

  if (action === "unpublish") {
    return {
      publishedAt: null,
      publishedBy: null,
      version: version + 1,
      published: false,
      eventType: publishedAt ? "shortlist_updated" : null,
    };
  }

  if (action === "edit") {
    return {
      publishedAt,
      publishedBy,
      version: publishedAt ? version + 1 : version,
      published: Boolean(publishedAt),
      eventType: publishedAt ? "shortlist_updated" : null,
    };
  }

  throw new Error(`Unknown shortlist action: ${action}`);
}

/** Minimal aggregate event payload; no survey answers or private metadata. */
export function shortlistEventPayload({ version, destinationCount, published }) {
  return {
    version,
    destinationCount,
    published: Boolean(published),
  };
}
