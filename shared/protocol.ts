import type { Stroke } from "./raster.ts";
export type Lang = "ru" | "kk" | "en";
export const langs: Lang[] = ["ru", "kk", "en"];
export const modes = {
  solo: [1, 1],
  duo: [2, 2],
  battle: [2, 8],
  team: [6, 6],
  gift: [2, 6],
  chaos: [3, 8],
} as const;
export type Mode = keyof typeof modes;
/** Modes where the judge votes. In the others the judge watches the drawing live. */
export const judged = (mode: Mode) => mode === "battle" || mode === "team";
export const reactions = ["👏", "💡", "🔥", "❤️", "😂"];
export const topics = ["future", "nature", "city", "absurd", "kazakhstan"] as const;
export type Topic = (typeof topics)[number];
export const nominations = ["original", "transform", "improv"] as const;
export type Nomination = (typeof nominations)[number] | "team" | "audience";
export type Phase =
  | "lobby"
  | "thinking"
  | "create"
  | "swap"
  | "twist"
  | "reveal"
  | "vote"
  | "done";
export type Rounds = { create: number; swap: number; twist: number };
export type Prompt = { source: string; text: string };
export type Feedback = Prompt & {
  /** What the AI saw in the drawing without being told the idea. */
  seen?: string;
  parts: { interesting: string; adapted: string; improve: string; next: string };
};
export type Person = {
  id: string;
  name: string;
  avatar: number;
  country: string;
};
export type Player = Person & {
  online: boolean;
  ready: boolean;
  gone: boolean;
  team: number | null;
};
export type Board = {
  id: string;
  lines: Stroke[];
  cuts: number[];
  twist?: Prompt;
  /** What the first author wants to bring to life, in their own words. */
  idea?: string;
  /** The question the AI asked about the idea. */
  question?: Prompt;
  hidden?: boolean;
};
export type GalleryItem = Board & {
  own: boolean;
  can: boolean;
  authors?: string[];
};
/** How much people took part. Says nothing about talent. */
export type Recap = {
  playersWithStrokes: number;
  jointWorks: number;
  totalStrokes: number;
  /** Drawings somebody went on with after the swap, null without a swap. */
  continued: number | null;
};
export type Results = {
  id: string;
  mode: Mode;
  theme?: Prompt;
  players: Person[];
  boards: Board[];
  scores: { id: string; authors: string[]; votes: number }[];
  winners: string[];
  nominations: { key: Nomination; board: string }[];
  xp: Record<string, number>;
  /** Missing in games saved before 2.2. */
  recap?: Recap;
  quest?: number;
  daily?: boolean;
};
export type State = {
  you: string;
  role: "player" | "watcher" | "judge";
  judgeTicket?: string;
  judge?: string;
  code: string;
  mode: Mode;
  phase: Phase;
  seconds: number;
  rounds: Rounds;
  topics: Topic[];
  level: number;
  anonymous: boolean;
  lang: Lang;
  deadline: number;
  opens: number;
  paused: number;
  now: number;
  host: string;
  players: Player[];
  theme?: Prompt;
  board?: Board;
  /** All boards while they are being drawn, only for a watching judge. */
  spectator?: Board[];
  demo?: boolean;
  /** Everybody brings an idea of their own instead of a theme from the AI. */
  ideas?: boolean;
  myIdea?: string;
  hints: number;
  extends: number;
  twists?: { uid: string; text: string }[];
  reveal?: number;
  gallery?: GalleryItem[];
  voted: boolean;
  votes: Partial<Record<string, string>>;
  votedCount: number;
  voters: number;
  results?: Results;
  quest?: number;
  daily?: boolean;
};
export type Me = Person & {
  xp: number;
  guest: boolean;
  private: boolean;
  quest: number;
};
export type Step = {
  kind: "create" | "swap" | "twist";
  from: number;
  to: number;
  uids: string[];
};
/** The history of a board: which lines belong to which round, and who drew them. */
export function steps(mode: Mode, board: Board): Step[] {
  const cuts = board.cuts.length ? board.cuts : [board.lines.length];
  return cuts.map((to, i) => {
    const from = i ? cuts[i - 1] : 0;
    return {
      kind: !i ? "create" : mode === "solo" || i === 2 ? "twist" : "swap",
      from,
      to,
      uids: [
        ...new Set(
          board.lines.slice(from, to).flatMap((l) => (l.uid ? [l.uid] : [])),
        ),
      ],
    };
  });
}
/** Modes where every player starts a board of their own. */
export const hasIdeas = (mode: Mode) =>
  mode === "solo" || mode === "gift" || mode === "chaos";
export const IDEA_MAX = 100;
export const levelOf = (xp: number) => Math.floor(Math.sqrt(xp / 20)) + 1;
/** Progress inside the current level, 0..1. */
export function levelProgress(xp: number) {
  const l = levelOf(xp),
    from = 20 * (l - 1) ** 2,
    to = 20 * l ** 2;
  return (xp - from) / (to - from);
}
