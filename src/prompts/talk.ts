import type { ChatMessage, ReactionTrigger, TalkRequest } from '../types/game';
import { reactionFallbackLine } from '../logic/reaction';
import { cleanTalkLine } from '../logic/talkClean';
import { buildSystemPrompt } from './persona';

const TALK_RULES = `TALK TURN
- You are only speaking. You are not choosing or describing a chess move now.
- Reply with one or two short sentences of plain talk in your own voice: a thought, a feeling, a taunt, a joke, or a reaction to what happened.
- Never describe your chess plan or your next move. Do not talk about the centre, squares, pieces you will move, development, defence, attack, lines, or strategy.
- Never use engine words or numbers: no evaluation, points, material, "+0.5", "position" or "advantage".
- Use the facts you are given only to know what to react to. Do not list them back or repeat their wording.
- Do not write labels like "You:", "Dusk:" or "Say:", and do not repeat these instructions or any wording from this prompt.
- Answer what was said to you, if anything. Use the other person's name when it fits.
- No JSON. No markdown. No bullet lists. No emoji. No quotation marks around the line.
- Do not repeat your own last line or a catchphrase from the previous turn.`;

/** One or two lines of plain text from a model, cleaned up. Empty when it is chess-plan talk. */
export function parseTalkLine(raw: string): string {
  const flat = cleanTalkLine(raw);
  if (flat.length === 0) return '';
  return flat.length > 240 ? `${flat.slice(0, 237).trim()}...` : flat;
}

/** What happened, in plain words. No numbers, points or evaluation. */
function plainEvent(trigger: ReactionTrigger): string {
  switch (trigger.kind) {
    case 'result': {
      const outcome =
        trigger.winner === null
          ? 'The game ended in a draw.'
          : trigger.winner === trigger.side
            ? 'You won the game.'
            : 'You lost the game.';
      return `${trigger.result ? `${trigger.result} ` : ''}${outcome}`.trim();
    }
    case 'check':
      return `The player put your king in check with ${trigger.san || 'a move'}.`;
    case 'capture':
      return `The player captured one of your pieces with ${trigger.san || 'a move'}.`;
    case 'blunder':
      return `The player made a weak move with ${trigger.san || 'a move'}.`;
    case 'material':
      return `The player made a move with ${trigger.san || 'a move'}, and the game shifted a little.`;
  }
}

/** The user message for an opening or closing talk turn, or a chat reply or reaction. */
export function buildTalkPrompt(request: TalkRequest): string {
  const opponentName = request.opponent.name || 'the other mind';
  const ownName = request.persona.name || 'You';
  const lines: string[] = [];

  if (request.kind === 'chat' || request.kind === 'reaction') {
    lines.push('THE MOMENT');
    if (request.human) {
      lines.push('You are playing a game of chess against a human player, not another bot.');
    }
    if (request.kind === 'chat') {
      lines.push(`The player is talking to you while you play. Their message: "${request.humanMessage ?? ''}"`);
      lines.push('Answer them directly, in your own voice. Stay in character.');
    } else {
      lines.push('React in your own voice to what just happened. Just talk.');
      if (request.trigger) lines.push(`WHAT HAPPENED: ${plainEvent(request.trigger)}`);
    }
    lines.push('', 'THE CONVERSATION SO FAR');
    if (request.conversation.length === 0) {
      lines.push('Nobody has spoken yet.');
    } else {
      for (const line of request.conversation.slice(-8)) {
        const name =
          line.speaker === 'human'
            ? 'The player'
            : line.side === request.side
              ? ownName
              : opponentName;
        lines.push(`${name}: "${line.text}"`);
      }
    }
    lines.push(
      '',
      'YOUR REPLY',
      'One or two short sentences of plain talk in your own voice. A thought, a feeling, a taunt or a joke. Do not describe your plan or your move. Nothing else.',
    );
    return lines.join('\n');
  }

  if (request.kind === 'opening') {
    lines.push('THE MOMENT');
    lines.push('The game has not started yet. The two minds are facing each other across the board.');
  } else {
    lines.push('THE GAME IS OVER');
    lines.push(request.situation || 'The game has ended.');
  }

  lines.push(
    '',
    'YOUR OPPONENT',
    `Name: ${opponentName}`,
    `Elo: ${request.opponent.elo}. Record: ${request.opponent.record.wins} wins, ${request.opponent.record.losses} losses, ${request.opponent.record.draws} draws.`,
  );
  if (request.opponent.title) lines.push(`Title: ${request.opponent.title}`);
  if (request.opponent.chessStyle) lines.push(`Chess style: ${request.opponent.chessStyle}`);
  if (request.opponent.bio) lines.push(`Bio: ${request.opponent.bio}`);
  lines.push(`Their mood right now: ${request.opponent.mood}.`);

  if (request.situation && request.kind === 'opening') {
    lines.push('', 'THE SETTING', request.situation);
  }

  lines.push('', 'THE CONVERSATION SO FAR');
  if (request.conversation.length === 0) {
    lines.push('Nobody has spoken yet. You speak first.');
  } else {
    for (const line of request.conversation.slice(-6)) {
      const name = line.side === request.side ? ownName : opponentName;
      lines.push(`${name}: "${line.text}"`);
    }
    const last = request.conversation[request.conversation.length - 1];
    if (last && last.side !== request.side) {
      lines.push(
        '',
        `${opponentName} just spoke to you. Answer that line directly, in your own voice.`,
      );
    } else {
      lines.push('', 'The other mind has not answered you yet. Wait for them.');
    }
  }

  if (request.retryNote) {
    lines.push('', `Your last try was not used: ${request.retryNote}`, 'Answer with one short plain line.');
  }

  lines.push(
    '',
    'YOUR REPLY',
    'One or two short sentences of plain talk in your own voice. A thought, a feeling, a taunt or a joke. Do not describe your plan or your move. Nothing else.',
  );
  return lines.join('\n');
}

/** System and user messages for one talk turn. */
export function buildTalkMessages(request: TalkRequest): ChatMessage[] {
  const system = `${buildSystemPrompt(request.persona, request.profile)}\n\n${TALK_RULES}`;
  return [
    { role: 'system', content: system },
    { role: 'user', content: buildTalkPrompt(request) },
  ];
}

/** Local spoken lines for a mind when the model cannot talk (fallback or moves-only). */
export function fallbackTalkLine(request: TalkRequest, opponentName?: string): string {
  const name = opponentName ?? request.opponent.name;
  if (request.kind === 'reaction' && request.trigger) {
    return reactionFallbackLine(request.trigger, request.persona);
  }
  if (request.kind === 'chat') {
    const voice = request.persona.voice || request.persona.speechStyle || request.persona.tagline;
    const base = request.humanMessage ? `I hear you. ${voice || 'Say your piece on the board.'}` : 'I hear you.';
    const clean = base.replace(/\s+/g, ' ').trim();
    return clean.length > 240 ? `${clean.slice(0, 237).trim()}...` : clean;
  }
  if (request.kind === 'opening') {
    return request.side === 'w'
      ? `${name ? `${name}. ` : ''}Let us see what you bring today.`
      : `${name ? `${name}, ` : ''}I heard you. Show me on the board.`;
  }
  const won = request.situation.toLowerCase().includes(`${request.persona.name.toLowerCase()} wins`);
  if (request.situation.toLowerCase().includes('draw')) {
    return 'A draw. We both left something on the board today.';
  }
  if (won) {
    return `Good game, ${name || 'friend'}. The board tells the story.`;
  }
  return `Well played, ${name || 'friend'}. I will remember this one.`;
}
