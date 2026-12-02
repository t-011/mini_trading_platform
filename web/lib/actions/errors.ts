import { unstable_rethrow } from "next/navigation";
import { ApiError, ApiUnreachableError } from "@/lib/go";

export function userMessage(error: unknown, byStatus: Partial<Record<number, string>> = {}) {
  unstable_rethrow(error);
  if (error instanceof ApiUnreachableError) return error.message;
  if (!(error instanceof ApiError)) return "Something went wrong. Try again.";
  return byStatus[error.status] ?? (error.status < 500 ? error.message : "The server had a problem. Try again.");
}
