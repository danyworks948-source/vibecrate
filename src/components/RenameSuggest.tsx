"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface Candidate {
  name: string;
  description: string;
}

type State =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "results"; candidates: Candidate[] }
  | { kind: "applying"; candidate: Candidate }
  | { kind: "applied"; candidate: Candidate }
  | { kind: "unavailable" }
  | { kind: "error"; message: string };

export function RenameSuggest({ playlistId }: { playlistId: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const router = useRouter();

  async function generate() {
    setState({ kind: "loading" });
    try {
      const res = await fetch(`/api/playlists/${playlistId}/suggest`, { method: "POST" });
      const data = (await res.json()) as { candidates?: Candidate[]; error?: string };
      if (res.status === 501) {
        setState({ kind: "unavailable" });
        return;
      }
      if (!res.ok || !data.candidates) throw new Error(data.error ?? "Failed to generate.");
      setState({ kind: "results", candidates: data.candidates });
    } catch (err) {
      setState({
        kind: "error",
        message: err instanceof Error ? err.message : "Failed to generate.",
      });
    }
  }

  async function apply(candidate: Candidate) {
    setState({ kind: "applying", candidate });
    try {
      const res = await fetch(`/api/playlists/${playlistId}/details`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: candidate.name, description: candidate.description }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not apply.");
      setState({ kind: "applied", candidate });
      router.refresh();
    } catch (err) {
      setState({
        kind: "error",
        message: err instanceof Error ? err.message : "Could not apply.",
      });
    }
  }

  if (state.kind === "unavailable") return null; // hide the feature entirely, not a broken button

  return (
    <div>
      {(state.kind === "idle" || state.kind === "error") && (
        <button
          type="button"
          onClick={generate}
          className="rounded-full border border-line px-5 py-2 text-sm transition-colors hover:border-amber hover:text-cream"
        >
          Suggest name & description
        </button>
      )}
      {state.kind === "error" && (
        <p className="mt-2 text-sm text-muted">{state.message}</p>
      )}
      {state.kind === "loading" && (
        <p className="text-sm text-muted">Thinking of names…</p>
      )}

      {(state.kind === "results" || state.kind === "applying" || state.kind === "applied") && (
        <div className="mt-3 space-y-2">
          {(state.kind === "results"
            ? state.candidates
            : [state.candidate]
          ).map((c) => (
            <div
              key={c.name}
              className="flex items-start justify-between gap-4 rounded-xl border border-line bg-raised p-4"
            >
              <div className="min-w-0">
                <p className="font-medium">{c.name}</p>
                <p className="mt-1 text-sm text-muted">{c.description}</p>
              </div>
              {state.kind === "results" && (
                <button
                  type="button"
                  onClick={() => apply(c)}
                  className="shrink-0 rounded-full bg-amber px-4 py-1.5 text-sm font-medium text-[#131118]"
                >
                  Use this
                </button>
              )}
              {state.kind === "applying" && (
                <span className="shrink-0 text-sm text-muted">Applying…</span>
              )}
              {state.kind === "applied" && (
                <span className="shrink-0 text-sm text-amber">Applied ✓</span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
