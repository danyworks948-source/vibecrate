"use client";

import { useState } from "react";
import Link from "next/link";

export interface OverlapPair {
  aId: string;
  bId: string;
  aName: string;
  bName: string;
  aCount: number;
  bCount: number;
  similarity: number;
  sharedTracks: number;
}

type MergeState =
  | { kind: "idle" }
  | { kind: "naming"; pair: OverlapPair; name: string }
  | { kind: "merging" }
  | { kind: "done"; id: string; trackCount: number }
  | { kind: "error"; message: string };

export function MergePanel({ pairs }: { pairs: OverlapPair[] }) {
  const [state, setState] = useState<MergeState>({ kind: "idle" });

  async function merge(pair: OverlapPair, name: string) {
    setState({ kind: "merging" });
    try {
      const res = await fetch("/api/playlists/merge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceIds: [pair.aId, pair.bId], name }),
      });
      const data = (await res.json()) as {
        id?: string;
        trackCount?: number;
        error?: string;
      };
      if (!res.ok || !data.id) throw new Error(data.error ?? "Merge failed.");
      setState({ kind: "done", id: data.id, trackCount: data.trackCount ?? 0 });
    } catch (err) {
      setState({
        kind: "error",
        message: err instanceof Error ? err.message : "Merge failed.",
      });
    }
  }

  if (pairs.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line p-12 text-center">
        <p className="font-display text-lg">No significant overlap.</p>
        <p className="mt-2 text-sm text-muted">
          None of your playlists share more than 30% of their tracks. Tidy.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {state.kind === "done" && (
        <div className="rounded-xl border border-amber/40 bg-surface px-5 py-4 text-sm">
          Merged into a new playlist with {state.trackCount} tracks.{" "}
          <Link href={`/playlist/${state.id}`} className="font-medium text-amber hover:underline">
            Open it →
          </Link>{" "}
          <span className="text-muted">
            Sources were not modified — delete them in Spotify when you&apos;re happy.
          </span>
        </div>
      )}
      {state.kind === "error" && (
        <div className="rounded-xl border border-line bg-surface px-5 py-4 text-sm">
          {state.message}
        </div>
      )}

      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {pairs.map((pair) => {
          const isNaming =
            state.kind === "naming" &&
            state.pair.aId === pair.aId &&
            state.pair.bId === pair.bId;
          return (
            <li key={`${pair.aId}-${pair.bId}`} className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {pair.aName}{" "}
                    <span className="font-mono text-xs text-muted">({pair.aCount})</span>
                    <span className="mx-2 text-muted">×</span>
                    {pair.bName}{" "}
                    <span className="font-mono text-xs text-muted">({pair.bCount})</span>
                  </p>
                  <p className="mt-1 font-mono text-xs text-muted">
                    {Math.round(pair.similarity * 100)}% similar · {pair.sharedTracks} shared tracks
                  </p>
                </div>
                {!isNaming && (
                  <button
                    type="button"
                    onClick={() =>
                      setState({
                        kind: "naming",
                        pair,
                        name: `${pair.aName} + ${pair.bName}`.slice(0, 100),
                      })
                    }
                    disabled={state.kind === "merging"}
                    className="rounded-full border border-line px-5 py-2 text-sm transition-colors hover:border-amber disabled:opacity-60"
                  >
                    Merge
                  </button>
                )}
              </div>

              {isNaming && (
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    value={state.name}
                    maxLength={100}
                    onChange={(e) => setState({ ...state, name: e.target.value })}
                    aria-label="New playlist name"
                    className="w-full max-w-sm rounded-lg border border-line bg-raised px-3.5 py-2 text-sm focus:border-amber"
                  />
                  <button
                    type="button"
                    onClick={() => merge(pair, state.name.trim())}
                    disabled={state.name.trim().length === 0}
                    className="rounded-full bg-amber px-5 py-2 text-sm font-medium text-[#131118] disabled:opacity-60"
                  >
                    Create merged playlist
                  </button>
                  <button
                    type="button"
                    onClick={() => setState({ kind: "idle" })}
                    className="text-sm text-muted hover:text-cream"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {state.kind === "merging" && (
        <p className="text-sm text-muted">Merging — this can take a few seconds…</p>
      )}
    </div>
  );
}
