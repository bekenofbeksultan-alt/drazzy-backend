import { useSyncExternalStore } from "react";
import type { Me } from "../../../shared/protocol.ts";
type Session = { token: string; user: Me } | null;
const KEY = "drazzy.session";
let session: Session = JSON.parse(localStorage.getItem(KEY) || "null");
const listeners = new Set<() => void>();
export const getSession = () => session;
export function setSession(next: Session) {
  session = next;
  if (next) localStorage.setItem(KEY, JSON.stringify(next));
  else localStorage.removeItem(KEY);
  listeners.forEach((f) => f());
}
export const useSession = () =>
  useSyncExternalStore(
    (f) => (listeners.add(f), () => listeners.delete(f)),
    getSession,
  );
export class ApiError extends Error {
  status: number;
  constructor(status: number) {
    super("HTTP " + status);
    this.status = status;
  }
}
export async function api<R>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<R> {
  const token = session?.token;
  const res = await fetch("/api" + path, {
    method,
    headers: {
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  // A guest pass or a sign-in lasts one day.
  if (res.status === 401 && path === "/me" && token === session?.token)
    setSession(null);
  if (!res.ok) throw new ApiError(res.status);
  return res.status === 204 ? (undefined as R) : res.json();
}
export async function refresh() {
  if (!session) return;
  const { token } = session;
  try {
    const user = await api<Me>("/me");
    if (session?.token === token) setSession({ token, user });
  } catch {
    // Offline: keep what we have.
  }
}
/** Signs in as a guest, or updates the current user. */
export async function identify(name: string, avatar: number) {
  if (!session)
    setSession(await api<Session>("/auth/guest", "POST", { name }));
  const { token, user } = session!;
  if (user.name !== name || user.avatar !== avatar)
    setSession({ token, user: await api<Me>("/me", "PATCH", { name, avatar }) });
}
