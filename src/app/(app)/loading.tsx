export default function Loading() {
  return (
    <div className="flex flex-col items-center gap-4 py-32" role="status" aria-live="polite">
      <div className="relative h-16 w-16">
        <div className="disc-spin h-full w-full rounded-full bg-[#141118] dark:bg-raised">
          <div className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber" />
        </div>
      </div>
      <p className="font-mono text-xs tracking-widest text-muted uppercase">
        Digging through the crate…
      </p>
    </div>
  );
}
