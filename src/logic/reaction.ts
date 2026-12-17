import { Chess } from 'chess.js';
import type { Side } from '../types/bot';
import type { MoveRecord, ReactionTrigger } from '../types/game';
import type { Persona } from '../types/persona';
import { PIECE_VALUES, materialFromFen } from './chessView';
import { evaluateFen, formatEval } from './eval';

/** Eval swing (in pawns) that counts as a blunder or a material event. */
export const BLUNDER_SWING = 2.5;
export const MATERIAL_SWING = 1.0;
/** A hanging piece of at least this value is a blunder. */
export const HANGING_VALUE = 3;

export interface ReactionInput {
  /** The side the persona plays. */
  personaSide: Side;
  beforeFen: string;
  afterFen: string;
  move: MoveRecord;
  gameOver: boolean;
  winner: Side | null;
  result: string | null;
  ply: number;
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

const PIECE_WORDS: Record<number, string> = {
  1: 'pawn',
  3: 'bishop or knight',
  5: 'rook',
  9: 'queen',
};

/** Highest value of a piece the side to move can take right now, 0 if none. */
function bestCaptureNow(fen: string): number {
  try {
    const chess = new Chess(fen);
    const moves = chess.moves({ verbose: true }) as unknown as { captured?: string }[];
    let best = 0;
    for (const move of moves) {
      if (!move.captured) continue;
      best = Math.max(best, PIECE_VALUES[move.captured] ?? 0);
    }
    return best;
  } catch {
    return 0;
  }
}

const balanceWords = (diff: number): string =>
  diff === 0 ? 'even on material' : diff > 0 ? `${diff} points up` : `${-diff} points down`;

/**
 * Decide whether the persona should send a reaction after a human move.
 * Quiet moves return null. Key events return a trigger with real board facts.
 */
export function detectReaction(input: ReactionInput): ReactionTrigger | null {
  const sign = input.personaSide === 'w' ? 1 : -1;
  const evalBefore = round2(evaluateFen(input.beforeFen) * sign);
  const evalAfter = round2(evaluateFen(input.afterFen) * sign);
  const swing = round2(evalAfter - evalBefore);
  const material = materialFromFen(input.afterFen);
  const own = material[input.personaSide];
  const theirs = material[input.personaSide === 'w' ? 'b' : 'w'];
  const diff = own - theirs;
  const san = input.move.san;
  const base = {
    side: input.personaSide,
    ply: input.ply,
    san,
    evalBefore,
    evalAfter,
    capturedValue: input.move.capturedValue,
  };

  if (input.gameOver) {
    const outcome = input.winner === null ? 'draw' : input.winner === input.personaSide ? 'win' : 'loss';
    const facts = `${input.result ?? 'Game over.'} The game lasted ${input.ply} plies. Final evaluation for you: ${formatEval(evalAfter)} pawns. You ${outcome === 'win' ? 'won' : outcome === 'loss' ? 'lost' : 'drew'}.`;
    return { ...base, kind: 'result', facts, winner: input.winner, result: input.result };
  }

  if (san.includes('+')) {
    const facts = `${san}: the player put your king in check. You are ${balanceWords(diff)}. Evaluation for you: ${formatEval(evalAfter)} pawns.`;
    return { ...base, kind: 'check', facts };
  }

  if (input.move.capturedValue > 0) {
    const piece = PIECE_WORDS[input.move.capturedValue] ?? 'piece';
    const facts = `${san}: the player captured your ${piece} (${input.move.capturedValue} points). You are ${balanceWords(diff)}. Evaluation for you: ${formatEval(evalAfter)} pawns.`;
    return { ...base, kind: 'capture', facts };
  }

  const hanging = bestCaptureNow(input.afterFen);
  if (swing <= -BLUNDER_SWING || hanging >= HANGING_VALUE) {
    const facts =
      swing <= -BLUNDER_SWING
        ? `${san}: the player blundered. Evaluation for you swung from ${formatEval(evalBefore)} to ${formatEval(evalAfter)} pawns. You are ${balanceWords(diff)}.`
        : `${san}: the player left a piece hanging. You can take a piece worth ${hanging} points. You are ${balanceWords(diff)}.`;
    return { ...base, kind: 'blunder', facts };
  }

  if (Math.abs(swing) >= MATERIAL_SWING) {
    const facts = `${san}: the evaluation changed from ${formatEval(evalBefore)} to ${formatEval(evalAfter)} pawns for you. Evaluation for you: ${formatEval(evalAfter)} pawns. You are ${balanceWords(diff)}.`;
    return { ...base, kind: 'material', facts };
  }

  return null;
}

/** A result trigger for games that end without a human move (resign, mate by the persona). */
export function resultReaction(input: {
  personaSide: Side;
  fen: string;
  winner: Side | null;
  result: string | null;
  ply: number;
  lastSan?: string;
}): ReactionTrigger {
  const sign = input.personaSide === 'w' ? 1 : -1;
  const evalAfter = round2(evaluateFen(input.fen) * sign);
  const outcome = input.winner === null ? 'draw' : input.winner === input.personaSide ? 'win' : 'loss';
  return {
    kind: 'result',
    side: input.personaSide,
    ply: input.ply,
    san: input.lastSan ?? '',
    facts: `${input.result ?? 'Game over.'} The game lasted ${input.ply} plies. Final evaluation for you: ${formatEval(evalAfter)} pawns. You ${outcome === 'win' ? 'won' : outcome === 'loss' ? 'lost' : 'drew'}.`,
    evalBefore: evalAfter,
    evalAfter,
    capturedValue: 0,
    winner: input.winner,
    result: input.result,
  };
}

/**
 * A short in-character line when the model cannot answer.
 * It uses the persona's own sheet fields and the real event facts.
 */
export function reactionFallbackLine(trigger: ReactionTrigger, persona: Persona): string {
  const san = trigger.san;
  const evalText = formatEval(trigger.evalAfter);
  let line: string;
  switch (trigger.kind) {
    case 'result': {
      if (trigger.winner === null) {
        line = persona.whenLosing || 'A draw. We both left something on the board.';
      } else if (trigger.winner === trigger.side) {
        line = persona.whenWinning || 'A win. Good game.';
      } else {
        line = persona.onLoss || persona.whenLosing || 'Good game. You earned that one.';
      }
      const result = (trigger.result ?? '').trim();
      if (result && !line.includes(result)) line = `${line} ${result}`;
      break;
    }
    case 'check':
      line = `${san}. ${persona.angerStyle || persona.onLoss || 'A check. I will answer it.'} Evaluation ${evalText} for me.`;
      break;
    case 'capture':
      line = `${san}. ${persona.onLoss || 'You took one of mine.'} Evaluation ${evalText} for me.`;
      break;
    case 'blunder':
      line = `${san}. ${persona.onCapture || 'A loose move.'} Evaluation ${evalText} for me.`;
      break;
    case 'material':
      line =
        trigger.evalAfter >= trigger.evalBefore
          ? `${san}. ${persona.whenWinning || 'The board tilts my way.'} Evaluation ${evalText} for me.`
          : `${san}. ${persona.whenLosing || 'I have fallen behind.'} Evaluation ${evalText} for me.`;
      break;
  }
  const clean = line.replace(/\s+/g, ' ').trim();
  return clean.length > 240 ? `${clean.slice(0, 237).trim()}...` : clean;
}
