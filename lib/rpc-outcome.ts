/**
 * Classification of a failed Supabase RPC call.
 *
 * PostgREST answers a refused call with a 4xx and a SQLSTATE/PostgREST code; the database
 * statement ended without committing. A thrown transport error, a 5xx, or a response with
 * no code may have committed, so it must never be reported as a rollback and must never be
 * retried automatically.
 */

export type RpcFailureKind = "rejected" | "unknown";

type RpcErrorLike = { code?: string | null; message?: string | null } | null | undefined;

export function classifyRpcFailure(
  error: RpcErrorLike,
  status: number | null | undefined,
): RpcFailureKind {
  const code = (error?.code ?? "").trim();
  const httpStatus = typeof status === "number" ? status : 0;

  return code.length > 0 && httpStatus >= 400 && httpStatus < 500 ? "rejected" : "unknown";
}

/** Keeps 64-hex activation hashes out of server logs. */
export function redactHashes(message: string | null | undefined): string {
  return (message ?? "").replace(/\b[0-9a-f]{64}\b/gi, "[redacted-hash]");
}
