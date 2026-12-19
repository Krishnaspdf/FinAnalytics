export type User = { id: string; name: string; email: string; created_at: string };

export class AuthError extends Error {
  constructor(message: string, readonly status: number, readonly field?: string, readonly code?: string) {
    super(message);
  }
}

// Same-origin: Next rewrites /api/v1/* to the Go API, so the session cookie stays first-party.
async function call<T>(path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1/auth${path}`, {
      method: body === undefined && path === "/me" ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new AuthError("Can't reach FinAnalytics right now. Check your connection.", 0, undefined, "network");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new AuthError(data?.error ?? "Something went wrong. Try again.", res.status, data?.field, data?.code);
  }
  return data as T;
}

export const signup = (name: string, email: string, password: string) => call<User>("/signup", { name, email, password });
export const login = (email: string, password: string) => call<User>("/login", { email, password });
export const logout = () => call<void>("/logout", {});

/** The signed-in user, or null when there's no valid session. */
export async function currentUser(): Promise<User | null> {
  try {
    return await call<User>("/me");
  } catch (e) {
    if (e instanceof AuthError && e.status === 401) return null;
    throw e;
  }
}
