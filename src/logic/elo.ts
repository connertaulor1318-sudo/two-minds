import type { Side } from '../types/bot';

/** Elo rating rules. Start at 1200, K = 32, a draw counts as half a point. */
export const START_ELO = 1200;
export const ELO_K = 32;
export const ELO_MIN = 100;
export const ELO_MAX = 3000;

export function expectedScore(myElo: number, opponentElo: number): number {
  return 1 / (1 + Math.pow(10, (opponentElo - myElo) / 400));
}

/** Rating change for one side from its own result (1 win, 0.5 draw, 0 loss). */
export function eloDelta(myElo: number, opponentElo: number, score: 0 | 0.5 | 1): number {
  const raw = ELO_K * (score - expectedScore(myElo, opponentElo));
  const rounded = Math.round(raw);
  // A decided game must always move the rating by at least one point.
  if (rounded === 0 && score !== 0.5) return raw >= 0 ? 1 : -1;
  return rounded;
}

export interface EloChange {
  whiteBefore: number;
  blackBefore: number;
  whiteAfter: number;
  blackAfter: number;
  whiteDelta: number;
  blackDelta: number;
}

export function clampElo(value: number): number {
  if (!Number.isFinite(value)) return START_ELO;
  return Math.min(ELO_MAX, Math.max(ELO_MIN, Math.round(value)));
}

/** Both rating changes for one finished game. Null winner means a draw. */
export function eloForGame(whiteElo: number, blackElo: number, winner: Side | null): EloChange {
  const whiteScore: 0 | 0.5 | 1 = winner === 'w' ? 1 : winner === 'b' ? 0 : 0.5;
  const blackScore: 0 | 0.5 | 1 = winner === 'b' ? 1 : winner === 'w' ? 0 : 0.5;
  const whiteDelta = eloDelta(whiteElo, blackElo, whiteScore);
  const blackDelta = eloDelta(blackElo, whiteElo, blackScore);
  return {
    whiteBefore: whiteElo,
    blackBefore: blackElo,
    whiteAfter: clampElo(whiteElo + whiteDelta),
    blackAfter: clampElo(blackElo + blackDelta),
    whiteDelta,
    blackDelta,
  };
}

/** Plain text for a rating change, e.g. "+16 → 1216". */
export function formatEloChange(before: number, after: number): string {
  const delta = after - before;
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta} → ${after}`;
}
