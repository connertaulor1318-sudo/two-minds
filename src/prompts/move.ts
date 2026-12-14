import type { Difficulty } from '../types/bot';
import type { ChatMessage, LegalMove, MoveRequest } from '../types/game';
import { moodModifiers } from '../logic/mood';
import { REPLY_SHAPE } from '../logic/reply';
import { buildSystemPrompt } from './persona';

const PIECE_NAMES: Record<number, string> = {
  1: 'a pawn',
  3: 'a bishop or knight',
  5: 'a rook',
  9: 'the queen',
};

const sideName = (side: 'w' | 'b'): string => (side === 'w' ? 'White' : 'Black');

/** One legal move, written for the hint level the difficulty asks for. */
export function describeLegalMove(move: LegalMove, hintLevel: number): string {
  if (hintLevel <= 0) return move.uci;
  const tags: string[] = [];
  if (hintLevel >= 1 && move.capture) {
    const taken = PIECE_NAMES[move.capturedValue] ?? 'a piece';
    tags.push(hintLevel >= 3 ? `takes ${taken}, ${move.capturedValue} points` : 'capture');
  }
  if (hintLevel >= 2 && move.check) tags.push(move.san.includes('#') ? 'checkmate' : 'check');
  if (hintLevel >= 3 && move.promotion) tags.push('promotes');
  const suffix = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
  return `${move.uci} ${move.san}${suffix}`;
}

/** The whole legal list, formatted for the hint level. */
export function formatLegalMoves(moves: readonly LegalMove[], hintLevel: number): string {
  if (hintLevel <= 0) return moves.map((move) => move.uci).join(', ');
  return moves.map((move) => `- ${describeLegalMove(move, hintLevel)}`).join('\n');
}

function hintInstruction(hintLevel: number): string {
  if (hintLevel <= 0) return 'Play sensibly. Pick one of these legal moves.';
  if (hintLevel === 1) {
    return 'Play sensibly. Captures are marked as captures; take one when it helps you.';
  }
  if (hintLevel === 2) {
    return 'Play sensibly. Captures are marked, and checks are marked with check or checkmate.';
  }
  return 'Play the strongest move you can see. The material count and the value of each capture are above.';
}

function memoryBlock(memory: readonly string[]): string {
  if (memory.length === 0) return 'No moves yet. You move first.';
  const pairs: string[] = [];
  for (let index = 0; index < memory.length; index += 2) {
    const number = Math.floor(index / 2) + 1;
    const white = memory[index] ?? '';
    const black = memory[index + 1] ?? '';
    pairs.push(`${number}. ${white}${black ? ` ${black}` : ''}`);
  }
  return pairs.join(' ');
}

/** The user message for one move. Everything the model needs, and nothing else. */
export function buildMovePrompt(
  request: MoveRequest,
  difficulty: Difficulty,
): string {
  const { own, theirs } = request.material;
  const balance = own - theirs;
  const balanceText =
    balance === 0
      ? 'the material is even'
      : balance > 0
        ? `you are ${balance} points up`
        : `you are ${-balance} points down`;
  const mood = moodModifiers(request.mood);
  const moveNumber = Math.floor((request.ply + 1) / 2);

  const parts: string[] = [
    'THE GAME',
    `You play ${sideName(request.side)}. It is your move: move ${moveNumber}, ply ${request.ply}.`,
    `FEN: ${request.fen}`,
  ];

  // The material count is part of the help a high difficulty gives.
  if (difficulty.hintLevel >= 2) {
    parts.push(`Material: you ${own} points, opponent ${theirs} points, so ${balanceText}.`);
  }

  parts.push(
    `Your mood now: ${request.mood}. ${mood.promptLine}`,
    '',
    'MOVES SO FAR',
    memoryBlock(request.memory),
    '',
    'YOUR LEGAL MOVES',
    formatLegalMoves(request.legal, difficulty.hintLevel),
    '',
    'WHAT TO DO',
    hintInstruction(difficulty.hintLevel),
    'Choose with your head and your character. Do not choose a move outside this list.',
    '',
    'YOUR REPLY',
    `Return one JSON object, and nothing else: ${REPLY_SHAPE}`,
  );

  if (request.retryNote) {
    parts.push(
      '',
      'YOUR LAST REPLY WAS NOT USED',
      `Reason: ${request.retryNote}`,
      'Answer again with one legal move from the list above.',
    );
  }

  return parts.join('\n');
}

/** System and user messages for one move. One call per turn uses both. */
export function buildMessages(request: MoveRequest, difficulty: Difficulty): ChatMessage[] {
  return [
    { role: 'system', content: buildSystemPrompt(request.persona) },
    { role: 'user', content: buildMovePrompt(request, difficulty) },
  ];
}
