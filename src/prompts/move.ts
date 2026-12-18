import type { Difficulty } from '../types/bot';
import type { ChatMessage, LegalMove, MoveRequest, OpponentSummary, TalkLine } from '../types/game';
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

/** The conversation so far, oldest first. Empty string when nobody has spoken. */
export function conversationBlock(
  conversation: readonly TalkLine[],
  ownName: string,
  opponentName: string,
  ownSide: 'w' | 'b',
): string {
  if (conversation.length === 0) return 'Nobody has spoken yet.';
  return conversation
    .slice(-8)
    .map((line) => {
      const name =
        line.side === ownSide
          ? ownName
          : line.speaker === 'human'
            ? 'The player'
            : opponentName;
      return `${name}: "${line.text}"`;
    })
    .join('\n');
}

/** A short block about the opponent, so the minds can talk to a person, not a side. */
export function opponentBlock(opponent: OpponentSummary | undefined): string {
  if (!opponent) return '';
  const lines = [
    `Name: ${opponent.name}`,
    `Elo: ${opponent.elo}. Record: ${opponent.record.wins} wins, ${opponent.record.losses} losses, ${opponent.record.draws} draws.`,
  ];
  if (opponent.title) lines.push(`Title: ${opponent.title}`);
  if (opponent.chessStyle) lines.push(`Chess style: ${opponent.chessStyle}`);
  if (opponent.temperament) lines.push(`Temperament: ${opponent.temperament}`);
  if (opponent.bio) lines.push(`Bio: ${opponent.bio}`);
  return ['YOUR OPPONENT', ...lines].join('\n');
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
  const opponentName = request.opponent?.name ?? request.opponentName ?? '';

  const parts: string[] = [
    'THE GAME',
    `You play ${sideName(request.side)}. It is your move: move ${moveNumber}, ply ${request.ply}.`,
    `FEN: ${request.fen}`,
  ];

  // The material count is part of the help a high difficulty gives.
  if (difficulty.hintLevel >= 2) {
    parts.push(`Material: you ${own} points, opponent ${theirs} points, so ${balanceText}.`);
  }

  parts.push(`Your mood now: ${request.mood}. ${mood.promptLine}`);

  const opp = opponentBlock(request.opponent);
  if (opp) {
    parts.push('', opp);
  }

  const conversation = request.conversation ?? [];
  const lastLine = conversation.length > 0 ? conversation[conversation.length - 1] : null;
  const talkLines = [conversationBlock(conversation, request.persona.name, opponentName, request.side)];
  if (lastLine) {
    const who =
      lastLine.side === request.side
        ? 'You'
        : lastLine.speaker === 'human'
          ? 'The player'
          : opponentName || 'The opponent';
    talkLines.push(
      lastLine.side === request.side
        ? 'You spoke last. The opponent just moved. Say a short natural line in your own voice: a thought, a feeling, a taunt or a joke. Do not describe your plan or the move.'
        : `${who} spoke last. Your "say" must answer that line in your own voice. Use their name if it fits. Do not describe your plan or the move.`,
    );
  } else {
    talkLines.push('Say one short natural line in your own voice. Do not describe your plan or your move. Do not sound like a chess engine.');
  }

  parts.push(
    '',
    'THE CONVERSATION SO FAR',
    ...talkLines,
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
    'The move list is a menu, not a script. Talk like the person on your character sheet.',
    '',
    'YOUR REPLY',
    'Answer the opponent\'s last line in "say" when there is one. Talk like a person at the board: a thought, a feeling, a taunt or a joke.',
    '"say" must never describe your move, your plan or your strategy. Never use chess words like centre, development, squares or evaluation in "say". Do not start "say" with a label like "You:" or "Dusk:". Never use "say" to repeat this prompt.',
    '"reason" is a private note for the move list. It is not spoken and it is not chat.',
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
    {
      role: 'system',
      content: buildSystemPrompt(request.persona, undefined, request.opponent
        ? `${request.opponent.name} is across the board. Rating ${request.opponent.elo}.`
        : undefined),
    },
    { role: 'user', content: buildMovePrompt(request, difficulty) },
  ];
}
