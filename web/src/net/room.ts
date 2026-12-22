import { useEffect, useState, useSyncExternalStore } from "react";
import { io, type Socket } from "socket.io-client";
import type { Results, State } from "../../../shared/protocol.ts";
import type { Stroke } from "../../../shared/raster.ts";
import { getSession, refresh, setSession } from "./session.ts";
export type Link = "off" | "wait" | "on" | "lost" | "replaced";
type Snapshot = {
  link: Link;
  /** The server has said whether we are in a room. */
  known: boolean;
  state?: State;
  /** Results survive somebody else pressing "play again". */
  last?: { code: string; results: Results };
  /** Server clock minus ours. */
  skew: number;
  closed?: "closed" | "kicked";
};
let snap: Snapshot = { link: "off", known: false, skew: 0 };
let socket: Socket | undefined;
const listeners = new Set<() => void>();
function set(next: Partial<Snapshot>) {
  snap = { ...snap, ...next };
  listeners.forEach((f) => f());
}
export const room = () => snap;
export const useRoom = () =>
  useSyncExternalStore((f) => (listeners.add(f), () => listeners.delete(f)), room);
/** Raw events for the canvas and one-off answers. */
export function on(event: string, fn: (...a: any[]) => void) {
  const s = connect();
  s?.on(event, fn);
  return () => void s?.off(event, fn);
}
export const send = (event: string, ...args: unknown[]) =>
  socket?.connected ? (socket.emit(event, ...args), true) : false;
export function connect() {
  const token = getSession()?.token;
  if (!token) return;
  if (socket && (socket.auth as { token: string }).token === token) {
    if (!socket.active && snap.link !== "replaced") socket.connect();
    return socket;
  }
  disconnect();
  const s = io({ auth: { token }, reconnectionDelayMax: 3000 });
  socket = s;
  set({ link: "wait" });
  s.on("connect", () => set({ link: "on" }));
  s.on("disconnect", (why) =>
    set({ link: why === "io server disconnect" ? "replaced" : "lost" }),
  );
  s.on("connect_error", (e) => {
    if (e.message === "unauthorized") {
      disconnect();
      setSession(null);
    } else set({ link: "lost" });
  });
  s.on("idle", () => set({ known: true, state: undefined }));
  s.on("state", (state: State) => {
    const { results, code } = state;
    set({
      known: true,
      state,
      closed: undefined,
      skew: state.now - Date.now(),
      last: results
        ? { code, results }
        : state.phase !== "lobby"
          ? undefined
          : snap.last,
    });
    if (results) void refresh();
  });
  s.on("patch", (p: Partial<State>) => {
    if (snap.state)
      set({
        state: { ...snap.state, ...p },
        skew: (p.now ?? 0) - Date.now(),
      });
  });
  // Changed in place: a judge gets hundreds of lines, the page must not re-render.
  const watched = (id: string) => snap.state?.spectator?.find((b) => b.id === id);
  s.on("watch:stroke", ({ board, index, ...line }: Stroke & { board: string; index: number }) => {
    const b = watched(board);
    if (b) b.lines[index] = line;
  });
  s.on("watch:board", ({ id, lines }: { id: string; lines: Stroke[] }) => {
    const b = watched(id);
    if (b) b.lines = lines;
  });
  s.on("closed", (_: string, why?: string) =>
    set({ state: undefined, closed: why === "kicked" ? "kicked" : "closed" }),
  );
  return s;
}
export function disconnect() {
  socket?.removeAllListeners();
  socket?.disconnect();
  socket = undefined;
  set({ link: "off", known: false, state: undefined, closed: undefined });
}
export function takeOver() {
  set({ link: "wait" });
  socket?.connect();
}
export class RoomError extends Error {}
function until<R>(fn: () => R | undefined | false, ms = 6000) {
  return new Promise<R>((resolve, reject) => {
    const t = setTimeout(() => {
      listeners.delete(look);
      reject(new RoomError("timeout"));
    }, ms);
    function look() {
      const v = fn();
      if (!v) return;
      clearTimeout(t);
      listeners.delete(look);
      resolve(v);
    }
    listeners.add(look);
    look();
  });
}
/** Creates, joins, watches or judges a room and resolves with its state. */
export async function enter(event: string, value: unknown): Promise<State> {
  const s = connect();
  if (!s) throw new RoomError("session");
  await until(() => snap.known && snap.link === "on");
  const code =
    typeof value === "string"
      ? value
      : (value as { code?: string } | undefined)?.code;
  if (snap.state) {
    if (snap.state.code === code) {
      s.emit("back");
      return snap.state;
    }
    await quit();
  }
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => finish(() => reject(new RoomError("timeout"))), 6000);
    const ok = (state: State) => finish(() => resolve(state));
    const no = (why: string) => finish(() => reject(new RoomError(why)));
    function finish(fn: () => void) {
      clearTimeout(t);
      s!.off("state", ok);
      s!.off("invalid", no);
      fn();
    }
    s.on("state", ok);
    s.on("invalid", no);
    s.emit(event, value);
  });
}
export async function quit() {
  if (!snap.state) return;
  if (!send("leave")) return;
  await until(() => !snap.state).catch(() => {});
}
/** Seconds left in the phase, following the server clock. */
export function useClock(state?: State) {
  const [, tick] = useState(0);
  const { skew } = useRoom();
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 200);
    return () => clearInterval(t);
  }, []);
  if (!state?.deadline) return { left: 0, handover: false };
  const now = Date.now() + skew;
  const ms = state.paused || state.deadline - Math.max(now, state.opens);
  return {
    left: Math.max(0, Math.ceil(ms / 1000)),
    handover: !state.paused && state.opens > now,
  };
}
