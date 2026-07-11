"use client";

/** Client-side JSON report download — no server round trip needed. */
export function ExportButton({
  filename,
  report,
}: {
  filename: string;
  report: unknown;
}) {
  function download() {
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename.replace(/[^\w.-]+/g, "-").toLowerCase()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <button
      type="button"
      onClick={download}
      className="rounded-full border border-line px-5 py-2 text-sm text-muted transition-colors hover:border-amber hover:text-cream"
    >
      Export report
    </button>
  );
}
