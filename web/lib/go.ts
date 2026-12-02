const API_URL = process.env.API_URL ?? "http://localhost:8099";
const TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message || "Something went wrong. Try again.");
  }
}

export class ApiUnreachableError extends ApiError {
  constructor() {
    super(503, "Can't reach the trading server. It may be down or restarting, so try again in a moment.");
  }
}

type CallOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  token?: string;
  body?: unknown;
};

export async function callGo<T>(path: string, { method = "GET", token, body }: CallOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiUnreachableError();
  }

  if (response.status === 204) return undefined as T;
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, typeof payload?.Error === "string" ? payload.Error : "");
  }
  return payload as T;
}
