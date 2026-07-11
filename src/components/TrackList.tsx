"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatTrackDuration, type TrackRow } from "@/lib/track-row";

interface TrackListProps {
  playlistId: string;
  initialTracks: TrackRow[];
  initialSnapshotId: string;
  canEdit: boolean;
}

type SortKey = "position" | "name" | "artist" | "album" | "added" | "duration";

const PAGE_SIZE = 100;

const sorters: Record<SortKey, (a: TrackRow, b: TrackRow) => number> = {
  position: (a, b) => a.position - b.position,
  name: (a, b) => a.name.localeCompare(b.name),
  artist: (a, b) => a.artists.localeCompare(b.artists),
  album: (a, b) => a.album.localeCompare(b.album),
  added: (a, b) => (a.addedAt ?? "").localeCompare(b.addedAt ?? ""),
  duration: (a, b) => a.durationMs - b.durationMs,
};

export function TrackList({
  playlistId,
  initialTracks,
  initialSnapshotId,
  canEdit,
}: TrackListProps) {
  const router = useRouter();
  const [tracks, setTracks] = useState(initialTracks);
  const [snapshotId, setSnapshotId] = useState(initialSnapshotId);
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("position");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const dragFrom = useRef<number | null>(null);
  const [dragOverPosition, setDragOverPosition] = useState<number | null>(null);

  const isDefaultView = query.trim() === "" && sortKey === "position" && sortDir === "asc";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = q
      ? tracks.filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            t.artists.toLowerCase().includes(q) ||
            t.album.toLowerCase().includes(q)
        )
      : tracks;
    const sorted = [...base].sort(sorters[sortKey]);
    return sortDir === "asc" ? sorted : sorted.reverse();
  }, [tracks, query, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  function resetToFirstPage() {
    setPage(0);
  }

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    resetToFirstPage();
  }

  function toggleSelect(position: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(position)) next.delete(position);
      else next.add(position);
      return next;
    });
  }

  function selectAllOnPage() {
    setSelected((prev) => {
      const next = new Set(prev);
      paged.forEach((t) => next.add(t.position));
      return next;
    });
  }

  function clearSelection() {
    setSelected(new Set());
  }

  /** Renumbers positions 0..n-1 after any mutation that shifts the playlist. */
  function renumber(list: TrackRow[]): TrackRow[] {
    return list.map((t, i) => ({ ...t, position: i }));
  }

  async function removeSelected() {
    if (selected.size === 0 || busy) return;
    setBusy(true);
    setMessage(null);

    const targets = tracks.filter((t) => selected.has(t.position));
    const byUri = new Map<string, number[]>();
    for (const t of targets) {
      byUri.set(t.uri, [...(byUri.get(t.uri) ?? []), t.position]);
    }
    const removals = [...byUri.entries()].map(([uri, positions]) => ({ uri, positions }));

    try {
      const res = await fetch(`/api/playlists/${playlistId}/tracks/remove`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ removals }),
      });
      const data = (await res.json()) as { removed?: number; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Removal failed.");

      setTracks((prev) => renumber(prev.filter((t) => !selected.has(t.position))));
      clearSelection();
      setMessage(`Removed ${data.removed ?? targets.length} tracks.`);
      router.refresh(); // stats/health/duplicate counts elsewhere on the page changed
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Removal failed.");
    } finally {
      setBusy(false);
    }
  }

  async function moveTrack(from: number, to: number) {
    if (from === to || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`/api/playlists/${playlistId}/reorder`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from, to, snapshotId }),
      });
      const data = (await res.json()) as {
        snapshotId?: string;
        moved?: boolean;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Reorder failed.");

      if (data.snapshotId) setSnapshotId(data.snapshotId);
      setTracks((prev) => {
        const list = [...prev].sort((a, b) => a.position - b.position);
        const [item] = list.splice(from, 1);
        list.splice(to, 0, item);
        return renumber(list);
      });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Reorder failed.");
    } finally {
      setBusy(false);
    }
  }

  function onDrop(targetPosition: number) {
    setDragOverPosition(null);
    if (dragFrom.current === null) return;
    void moveTrack(dragFrom.current, targetPosition);
    dragFrom.current = null;
  }

  const columns: { key: SortKey; label: string }[] = [
    { key: "name", label: "Title" },
    { key: "artist", label: "Artist" },
    { key: "album", label: "Album" },
    { key: "added", label: "Added" },
    { key: "duration", label: "Time" },
  ];

  return (
    <div className="rounded-2xl border border-line bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold">
          All tracks <span className="font-mono text-sm text-muted">({tracks.length})</span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              resetToFirstPage();
            }}
            placeholder="Search this playlist"
            aria-label="Search tracks"
            className="w-56 rounded-lg border border-line bg-raised px-3 py-1.5 text-sm placeholder:text-muted focus:border-amber"
          />
        </div>
      </div>

      {!isDefaultView && canEdit && (
        <p className="mt-3 font-mono text-xs text-muted">
          Drag-to-reorder is available in default sort with no search active.
          Use “Top” / “Bottom” to move a track from any view.
        </p>
      )}

      {selected.size > 0 && canEdit && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-raised px-4 py-2.5 text-sm">
          <span>{selected.size} selected</span>
          <div className="flex items-center gap-3">
            <button type="button" onClick={clearSelection} className="text-muted hover:text-cream">
              Clear
            </button>
            <button
              type="button"
              onClick={removeSelected}
              disabled={busy}
              className="rounded-full bg-amber px-4 py-1.5 font-medium text-[#131118] disabled:opacity-60"
            >
              {busy ? "Removing…" : "Remove selected"}
            </button>
          </div>
        </div>
      )}
      {message && <p className="mt-3 text-sm text-muted">{message}</p>}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-line text-left font-mono text-xs text-muted uppercase">
              {canEdit && (
                <th className="w-8 py-2">
                  <input
                    type="checkbox"
                    aria-label="Select all on this page"
                    checked={paged.length > 0 && paged.every((t) => selected.has(t.position))}
                    onChange={(e) => (e.target.checked ? selectAllOnPage() : clearSelection())}
                    className="accent-[var(--amber)]"
                  />
                </th>
              )}
              {columns.map((col) => (
                <th key={col.key} className="py-2 pr-4">
                  <button
                    type="button"
                    onClick={() => toggleSort(col.key)}
                    className="flex items-center gap-1 hover:text-cream"
                  >
                    {col.label}
                    {sortKey === col.key && <span>{sortDir === "asc" ? "↑" : "↓"}</span>}
                  </button>
                </th>
              ))}
              {canEdit && <th className="py-2 text-right">Move</th>}
            </tr>
          </thead>
          <tbody>
            {paged.map((t) => (
              <tr
                key={`${t.uri}-${t.position}`}
                draggable={canEdit && isDefaultView}
                onDragStart={() => {
                  dragFrom.current = t.position;
                }}
                onDragOver={(e) => {
                  if (!isDefaultView) return;
                  e.preventDefault();
                  setDragOverPosition(t.position);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  onDrop(t.position);
                }}
                onDragEnd={() => setDragOverPosition(null)}
                className={`border-b border-line/60 ${
                  dragOverPosition === t.position ? "bg-raised" : ""
                } ${canEdit && isDefaultView ? "cursor-grab active:cursor-grabbing" : ""}`}
              >
                {canEdit && (
                  <td className="py-2">
                    <input
                      type="checkbox"
                      aria-label={`Select ${t.name}`}
                      checked={selected.has(t.position)}
                      onChange={() => toggleSelect(t.position)}
                      className="accent-[var(--amber)]"
                    />
                  </td>
                )}
                <td className="max-w-[220px] truncate py-2 pr-4" title={t.name}>
                  {t.name}
                  {t.explicit && (
                    <span className="ml-1.5 rounded bg-raised px-1 font-mono text-[10px] text-muted">
                      E
                    </span>
                  )}
                </td>
                <td className="max-w-[160px] truncate py-2 pr-4 text-muted" title={t.artists}>
                  {t.artists}
                </td>
                <td className="max-w-[160px] truncate py-2 pr-4 text-muted" title={t.album}>
                  {t.album}
                </td>
                <td className="py-2 pr-4 font-mono text-xs text-muted">
                  {t.addedAt ? t.addedAt.slice(0, 10) : "—"}
                </td>
                <td className="py-2 pr-4 font-mono text-xs text-muted">
                  {formatTrackDuration(t.durationMs)}
                </td>
                {canEdit && (
                  <td className="py-2 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => moveTrack(t.position, 0)}
                      disabled={busy || t.position === 0}
                      className="px-1.5 font-mono text-xs text-muted hover:text-cream disabled:opacity-30"
                      title="Move to top"
                    >
                      Top
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTrack(t.position, tracks.length - 1)}
                      disabled={busy || t.position === tracks.length - 1}
                      className="px-1.5 font-mono text-xs text-muted hover:text-cream disabled:opacity-30"
                      title="Move to bottom"
                    >
                      Bottom
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>

        {paged.length === 0 && (
          <p className="py-10 text-center text-sm text-muted">
            No tracks match “{query}”.
          </p>
        )}
      </div>

      {pageCount > 1 && (
        <div className="mt-4 flex items-center justify-between font-mono text-xs text-muted">
          <span>
            Page {page + 1} of {pageCount}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="rounded border border-line px-3 py-1 disabled:opacity-30"
            >
              Prev
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
              disabled={page >= pageCount - 1}
              className="rounded border border-line px-3 py-1 disabled:opacity-30"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
