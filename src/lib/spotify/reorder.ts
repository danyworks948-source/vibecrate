export interface ReorderPayload {
  range_start: number;
  insert_before: number;
  range_length: number;
}

/**
 * Computes the payload for Spotify's PUT /playlists/{id}/tracks
 * reorder endpoint from a plain "move item at `from` to end up at
 * `to`" instruction (both indices are positions in the list BEFORE
 * the move — the same convention a drag-and-drop UI naturally uses).
 *
 * Spotify's `insert_before` is the index, in the pre-move list,
 * before which the moved block should land — it does NOT
 * pre-account for the block being removed first. Per Spotify's own
 * reference example: moving index 1 → final index 2 requires
 * insert_before = 3, not 2, because removing the 1-item block first
 * shifts everything after it left by one, so the item originally at
 * index 3 becomes the new index 2 — and "insert before that item"
 * is what lands our moved item at final index 2.
 *
 * Rule: if the target position is AFTER the source, Spotify's index
 * shifts by +1 (insert_before = to + 1); if it's BEFORE, no
 * adjustment is needed (insert_before = to). Equal positions are a
 * no-op and return null so callers can skip the network call.
 */
export function computeReorderPayload(
  from: number,
  to: number,
  rangeLength = 1
): ReorderPayload | null {
  if (from === to) return null;
  return {
    range_start: from,
    insert_before: to > from ? to + 1 : to,
    range_length: rangeLength,
  };
}
