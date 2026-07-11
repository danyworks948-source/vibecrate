const ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages";
// Configurable so a model rename/deprecation doesn't require a code
// change. Haiku is the default: naming/description is a short,
// bounded-creativity task that doesn't need a larger model.
const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-haiku-4-5-20251001";

export interface NamingCandidate {
  name: string;
  description: string;
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super("ANTHROPIC_API_KEY is not set.");
    this.name = "AiNotConfiguredError";
  }
}

export class AiRequestError extends Error {}

/**
 * Asks Claude for playlist name + description candidates from a
 * compact summary of the playlist's contents. We never send full
 * track lists — top artists, genres, and decade spread are enough
 * signal and keep the request small and the user's data minimal.
 */
export async function suggestPlaylistNames(summary: {
  currentName: string;
  trackCount: number;
  topArtists: string[];
  topGenres: string[];
  decades: string[];
}): Promise<NamingCandidate[]> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new AiNotConfiguredError();

  const prompt = `You are naming a Spotify playlist. Given this summary, propose 3 distinct name + description options. Descriptions must be under 200 characters, no hashtags, no emoji spam (one emoji max if it truly fits), plain conversational tone.

Current name: ${summary.currentName}
Track count: ${summary.trackCount}
Top artists: ${summary.topArtists.join(", ") || "unknown"}
Top genres: ${summary.topGenres.join(", ") || "unknown"}
Decade spread: ${summary.decades.join(", ") || "unknown"}

Respond with ONLY a JSON array, no markdown fences, no preamble:
[{"name": "...", "description": "..."}, {"name": "...", "description": "..."}, {"name": "...", "description": "..."}]`;

  const res = await fetch(ANTHROPIC_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 600,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!res.ok) {
    throw new AiRequestError(`Anthropic API returned ${res.status}`);
  }

  const data = (await res.json()) as {
    content: { type: string; text?: string }[];
  };
  const text = data.content.find((b) => b.type === "text")?.text ?? "";
  const cleaned = text.replace(/```json|```/g, "").trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new AiRequestError("Model returned unparseable output.");
  }

  if (
    !Array.isArray(parsed) ||
    !parsed.every(
      (c): c is NamingCandidate =>
        typeof c === "object" &&
        c !== null &&
        typeof (c as NamingCandidate).name === "string" &&
        typeof (c as NamingCandidate).description === "string"
    )
  ) {
    throw new AiRequestError("Model returned an unexpected shape.");
  }

  return parsed.slice(0, 3).map((c) => ({
    name: c.name.slice(0, 100),
    description: c.description.slice(0, 300),
  }));
}
