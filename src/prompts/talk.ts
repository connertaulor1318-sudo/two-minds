import type { ChatMessage, TalkRequest } from '../types/game';
import { reactionFallbackLine } from '../logic/reaction';
import { buildSystemPrompt } from './persona';

const TALK_RULES = `TALK TURN
- You are speaking out loud at the board, not making a chess move this turn.
- Reply with one or two short sentences of plain text in your own voice.
- No JSON. No markdown. No bullet lists. No emoji. No quotation marks around the line.
- Answer the other mind's last line. Use their name if it fits.
- When your opponent is a human player, talk to them as a person across the board, not as another bot. Answer their chat messages directly.
- A reaction is a short in-character response to the move or event you are told about. Use the real facts given to you, not a generic line.
- Do not sound like a chess engine. No numbers, no evaluation talk, no "the position is balanced".
- Do not repeat your own last line or a catchphrase from your previous turn.`;

const clean = (value: string): string => value.replace(/\s+/g, ' ').trim();

/** One or two lines of plain text from a model, cleaned up. */
export function parseTalkLine(raw: string): string {
  const text = raw
    .replace(/```[a-zA-Z]*\n?/g, '')
    .replace(/^\s*["'“”]+|["'“”]+\s*$/g, '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•]\s*/, '').trim())
    .filter((line) => line.length > 0 && !/^\{.*\}$/.test(line))
    .join(' ');
  const flat = clean(text).replace(/^["'“”]+|["'“”]+$/g, '').trim();
  if (flat.length === 0) return '';
  return flat.length > 240 ? `${flat.slice(0, 237).trim()}...` : flat;
}

/** The user message for an opening or closing talk turn. */
export function buildTalkPrompt(request: TalkRequest): string {
  const opponentName = request.opponent.name || 'the other mind';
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
      lines.push('React in character to what the player just did on the board, or to the result.');
      if (request.trigger) lines.push(`WHAT HAPPENED: ${request.trigger.facts}`);
    }
    if (request.situation) lines.push('', 'THE BOARD NOW', request.situation);
    lines.push('', 'THE CONVERSATION SO FAR');
    if (request.conversation.length === 0) {
      lines.push('Nobody has spoken yet.');
    } else {
      for (const line of request.conversation.slice(-8)) {
        const name = line.speaker === 'human' ? 'The player' : line.side === request.side ? 'You' : opponentName;
        lines.push(`${name}: "${line.text}"`);
      }
    }
    if (request.kind === 'reaction' && request.trigger) {
      lines.push(
        '',
        `Event: ${request.trigger.kind}. Move: ${request.trigger.san || 'none'}. Evaluation for you: ${request.trigger.evalAfter} pawns.`,
      );
    }
    lines.push('', 'YOUR REPLY', 'One or two short sentences of plain text in your own voice. Nothing else.');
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
      const name = line.side === request.side ? 'You' : opponentName;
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

  lines.push('', 'YOUR REPLY', 'One or two short sentences of plain text. Nothing else.');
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
