"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface GroupSummary {
  kind: "exact" | "fuzzy";
  keeper: string;
  count: number;
}

interface CleanPanelProps {
  playlistId: string;
  canEdit: boolean;
  dupCount: number;
  groups: GroupSummary[];
}

type Status =
  | { kind: "idle" }
  | { kind: "cleaning" }
  | { kind: "cleaned"; removed: number; undoUris: string[] }
  | { kind: "restoring" }
  | { kind: "restored"; count: number }
  | { kind: "error"; message: string };

export function CleanPanel({ playlistId, canEdit, dupCount, groups }: CleanPanelProps) {
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [expanded, setExpanded] = useState(false);
  const router = useRouter();

  async function clean() {
    setStatus({ kind: "cleaning" });
    try {
      const res = await fetch(`/api/playlists/${playlistId}/dedupe`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        removed?: number;
        undoUris?: string[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Cleaning failed.");
      setStatus({
        kind: "cleaned",
        removed: data.removed ?? 0,
        undoUris: data.undoUris ?? [],
      });
      router.refresh();
    } catch (err) {
      setStatus({
        kind: "error",
        message: err instanceof Error ? err.message : "Cleaning failed.",
      });
    }
  }

  async function undo(uris: string[]) {
    setStatus({ kind: "restoring" });
    try {
      const res = await fetch(`/api/playlists/${playlistId}/restore`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ uris }),
      });
      const data = (await res.json()) as { restored?: number; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Restore failed.");
      setStatus({ kind: "restored", count: data.restored ?? 0 });
      router.refresh();
    } catch (err) {
      setStatus({
        kind: "error",
        message: err instanceof Error ? err.message : "Restore failed.",
      });
    }
  }

  if (dupCount === 0 && status.kind === "idle") {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="font-display text-lg font-semibold">Duplicates</h2>
        <p className="mt-2 text-sm text-muted">
          This crate is clean — no duplicate tracks found.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-amber/40 bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold">
            {dupCount > 0
              ? `${dupCount} duplicate ${dupCount === 1 ? "track" : "tracks"} found`
              : "Duplicates"}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Exact re-adds plus fuzzy matches like remasters and radio edits.
            The earliest-added copy is always kept.
          </p>
        </div>

        {canEdit && dupCount > 0 && status.kind !== "cleaned" && (
          <button
            type="button"
            onClick={clean}
            disabled={status.kind === "cleaning"}
            className="rounded-full bg-amber px-6 py-2.5 font-medium text-[#131118] transition-transform hover:scale-[1.03] disabled:opacity-60"
          >
            {status.kind === "cleaning" ? "Cleaning…" : "Remove duplicates"}
          </button>
        )}
        {!canEdit && (
          <p className="font-mono text-xs text-muted">
            View only — you don&apos;t own this playlist.
          </p>
        )}
      </div>

      {status.kind === "cleaned" && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-raised px-4 py-3 text-sm">
          <span>
            Removed {status.removed} {status.removed === 1 ? "track" : "tracks"}.
          </span>
          <button
            type="button"
            onClick={() => undo(status.undoUris)}
            className="font-medium text-amber hover:underline"
          >
            Undo (restores to end of playlist)
          </button>
        </div>
      )}
      {status.kind === "restoring" && (
        <p className="mt-4 text-sm text-muted">Restoring…</p>
      )}
      {status.kind === "restored" && (
        <p className="mt-4 text-sm">
          Restored {status.count} {status.count === 1 ? "track" : "tracks"} to the
          end of the playlist.
        </p>
      )}
      {status.kind === "error" && (
        <p className="mt-4 rounded-xl bg-raised px-4 py-3 text-sm">
          {status.message}
        </p>
      )}

      {groups.length > 0 && (
        <div className="mt-5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="font-mono text-xs text-muted hover:text-cream"
          >
            {expanded ? "Hide" : "Show"} what gets removed
          </button>
          {expanded && (
            <ul className="mt-3 divide-y divide-line text-sm">
              {groups.map((g, i) => (
                <li key={i} className="flex items-center justify-between gap-4 py-2">
                  <span className="truncate">{g.keeper}</span>
                  <span className="shrink-0 font-mono text-xs text-muted">
                    {g.kind} · −{g.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
