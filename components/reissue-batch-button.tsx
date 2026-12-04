"use client";

/**
 * Per-row recovery action. Posts to the re-issue route (which returns a no-store CSV) and
 * asks for confirmation because it invalidates any code already printed for the batch.
 */
export function ReissueBatchButton({
  batchId,
  batchName,
  codeGeneration,
  className,
}: {
  batchId: string;
  batchName: string;
  codeGeneration: number;
  className?: string;
}) {
  return (
    <form
      method="post"
      action="/api/admin/tags/reissue"
      onSubmit={(event) => {
        if (
          !window.confirm(
            `Re-issue activation codes for "${batchName}"? Every unclaimed tag gets a new code and the CSV downloads once. Codes already printed for this batch stop working.`,
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <input type="hidden" name="batchId" value={batchId} />
      <input type="hidden" name="expectedGeneration" value={codeGeneration} />
      <button type="submit" className={className}>
        Re-issue
      </button>
    </form>
  );
}
