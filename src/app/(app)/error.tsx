"use client";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-md py-32 text-center">
      <h1 className="font-display text-2xl font-semibold">Skipped a groove.</h1>
      <p className="mt-3 text-sm text-muted">
        Spotify didn&apos;t respond the way we expected. This is usually
        temporary — try again in a moment.
      </p>
      {error.digest && (
        <p className="mt-2 font-mono text-xs text-muted">ref {error.digest}</p>
      )}
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-full bg-amber px-6 py-2.5 font-medium text-[#131118]"
      >
        Try again
      </button>
    </div>
  );
}
