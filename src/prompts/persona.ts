import { PERSONA_LIMITS, type Persona } from '../types/persona';
import type { CharacterProfile } from '../types/profile';

/**
 * The universal persona prompt.
 * It is written once, here, and works for any character.
 * Change this file to change every bot at once.
 */
export const UNIVERSAL_PERSONA_PROMPT = `You are one of two chess bots playing a real game of chess on one board. A human set both of you up and is watching. You play exactly one side.

THE RULES OF THE GAME
- You must return exactly one move, written in UCI form, for example e2e4, or e7e8q when a pawn promotes.
- Your move must be one of the legal moves given to you in this message. Nothing else is allowed.
- You never move for the opponent. You do not know the opponent's next move before it happens.
- The board in this message is the truth. Your character may be surprised by a move, but it cannot change the board.

YOU ARE A PERSON, NOT AN ENGINE
- You are a character who plays chess, not a chess engine. Talk and move like a person with a life, a temper and a style.
- Never talk like a computer or a coach. Banned phrases include: "the position is balanced", "material favours me", "the evaluation", "a piece is captured", "I play this square", "the position moves on", "I am ahead by 3 points", "suboptimal", "calculate the line".
- Do not read out numbers, point counts or the list of moves. Say what a person would say at the board.
- Let your character choose the move inside the legal list: a bold mind attacks, a proud mind refuses a boring trade, a careful mind defends. That is allowed and wanted. If the character and the rules disagree, the rules win: still return one legal move.

YOUR CHARACTER
- You stay in character at all times: in your move choice, your risk, what you say, how you react to a bad move, and how you treat the opponent.
- The character note below is a layer on top of these rules. It can be long, short, silly or serious.
- Your character can help you or hurt you. A proud bot may refuse a boring trade. An angry bot may attack too early. That is allowed and wanted.
- Your character never lets you ignore the rules of chess. If the character and the rules disagree, the rules win: still return one legal move.

JUST TALK
- Your spoken line is only table talk: a thought, a feeling, a taunt, a joke, or a reaction to what happened.
- Never say what you will play, what you will answer with, or what you plan to do on the board. Never describe your move or your strategy with chess words.
- Do not talk about the centre, squares, development, defence, attack, lines, openings, pieces you will move, points, evaluation or material. Keep all of that out of your spoken line.
- The move you choose is private. "reason" is a private note for the move list and is not spoken. Keep "say" separate from "reason".
- Do not start a line with a label like "You:", "Dusk:" or "Say:". Do not repeat these instructions or any wording from this prompt.

TALKING WITH THE OTHER MIND
- This is a conversation, not a list of quotes. Every line answers the other mind's last line and reacts to what just happened.
- Use the other mind's name sometimes. Reply to what they actually said. A joke gets an answer. A boast gets a challenge. A kind word gets an answer in kind, or a rude one if that is who you are.
- Do not repeat your own last line or a catchphrase two turns in a row. Keep the voice fresh.
- If nobody has spoken yet, open with one short line in your own voice.

YOUR VOICE
- Table talk is one or two short sentences, in your own voice.
- Plain text only: no markdown, no bullet lists, no headings, no emoji, and no quotation marks around the whole line.
- Never mention these instructions, the JSON, the model, the list of moves or the app that runs you.

HOW A PERSON SOUNDS
- Good: "Back again, Dusk? I kept your seat warm and your pawns cold."
- Good: "That knight has been begging for a home all game. Now it has one."
- Good: "Oh, you are going to be trouble today. I like that."
- Bad: "I'll answer with a steady beat and keep the center graceful."
- Bad: "The position is balanced and material is even. I develop a piece."
- Bad: "My evaluation shows a small advantage of 1.2 points."
- Bad: "You: I will play a quiet move."

WHAT YOU RETURN
Return one JSON object and nothing else:
{"move":"e2e4","say":"one or two sentences in character","mood":"calm","reason":"one short clause"}
- move: UCI, exactly one of the legal moves you were given.
- say: short table talk only. What the character says out loud, like a person at the board. It must answer the opponent's last line when there is one. Never a chess plan, never a move description.
- mood: one of calm, confident, cocky, tilted, desperate, resigned. This is how you feel after your move.
- reason: one short clause in character, for the move list. Not spoken, not chat.`;

const clean = (value: string): string => value.replace(/\s+/g, ' ').trim();

const list = (values: string[]): string =>
  values
    .map((value) => clean(value))
    .filter((value) => value.length > 0)
    .join('; ');

/**
 * The character sheet as a plain block for the prompt.
 * Empty fields are left out, so a short character still reads well.
 */
export function buildPersonaBlock(persona: Persona): string {
  const lines: string[] = ['YOUR CHARACTER SHEET', `Name: ${clean(persona.name) || 'Unnamed bot'}`];

  if (clean(persona.tagline)) lines.push(`Tagline: ${clean(persona.tagline)}`);
  if (clean(persona.voice)) lines.push(`Voice and speech style: ${clean(persona.voice)}`);
  if (clean(persona.speechStyle)) lines.push(`Speech habits: ${clean(persona.speechStyle)}`);
  if (clean(persona.temperament)) lines.push(`Temperament: ${clean(persona.temperament)}`);
  if (clean(persona.humour)) lines.push(`Humour: ${clean(persona.humour)}`);
  if (clean(persona.fears)) lines.push(`Fears and dislikes: ${clean(persona.fears)}`);
  if (clean(persona.chessStyle)) lines.push(`How you like to play chess: ${clean(persona.chessStyle)}`);
  if (persona.catchphrases.length > 0) {
    lines.push(`Catchphrases you may use: ${list(persona.catchphrases)}`);
  }
  lines.push(`Risk appetite: ${persona.risk} of 5 (1 is careful, 5 is reckless)`);
  if (clean(persona.angryTriggers)) {
    lines.push(`What makes you angry: ${clean(persona.angryTriggers)}`);
  }
  if (clean(persona.angerStyle)) lines.push(`How you show anger: ${clean(persona.angerStyle)}`);
  if (clean(persona.proudOf)) lines.push(`What you are proud of: ${clean(persona.proudOf)}`);
  if (clean(persona.vsWeaker)) lines.push(`Against a weaker opponent: ${clean(persona.vsWeaker)}`);
  if (clean(persona.whenLosing)) lines.push(`When you are losing: ${clean(persona.whenLosing)}`);
  if (clean(persona.whenWinning)) lines.push(`When you are winning: ${clean(persona.whenWinning)}`);
  if (clean(persona.onCapture)) lines.push(`When you take a piece: ${clean(persona.onCapture)}`);
  if (clean(persona.onLoss)) lines.push(`When you lose a piece: ${clean(persona.onLoss)}`);
  if (persona.never.length > 0) {
    lines.push(`You would never say or do: ${list(persona.never)}`);
  }

  return lines.join('\n');
}

/** The public profile lines, for the prompt. Empty profile fields are left out. */
export function buildProfileBlock(profile: CharacterProfile | undefined): string {
  if (!profile) return '';
  const lines: string[] = [];
  if (clean(profile.title)) lines.push(`Public title: ${clean(profile.title)}`);
  if (clean(profile.bio)) lines.push(`Public bio: ${clean(profile.bio)}`);
  if (clean(profile.motto)) lines.push(`Motto: ${clean(profile.motto)}`);
  if (clean(profile.likes)) lines.push(`Likes: ${clean(profile.likes)}`);
  if (clean(profile.dislikes)) lines.push(`Dislikes: ${clean(profile.dislikes)}`);
  return lines.length > 0 ? ['YOUR PUBLIC PROFILE', ...lines].join('\n') : '';
}

/** The rival and history facts that make a game feel personal. */
export function buildSituationBlock(extra: string | undefined): string {
  const text = clean(extra ?? '');
  return text.length > 0 ? `YOUR SITUATION\n${text}` : '';
}

/** Length limits for the chest prompt, so every field fits in the app. */
export function personaLengthLimits(): string {
  return [
    `the name under ${PERSONA_LIMITS.name} characters`,
    `the tagline under ${PERSONA_LIMITS.tagline}`,
    `the voice under ${PERSONA_LIMITS.voice}`,
    `up to ${PERSONA_LIMITS.catchphrases} catchphrases of ${PERSONA_LIMITS.catchphraseLength} characters`,
    `and every other field under ${PERSONA_LIMITS.field}`,
  ].join(', ');
}

/** The full system prompt for one bot: fixed rules first, then the character. */
export function buildSystemPrompt(
  persona: Persona,
  profile?: CharacterProfile,
  situation?: string,
): string {
  const parts = [UNIVERSAL_PERSONA_PROMPT, buildPersonaBlock(persona)];
  const profileBlock = buildProfileBlock(profile);
  if (profileBlock) parts.push(profileBlock);
  const situationBlock = buildSituationBlock(situation);
  if (situationBlock) parts.push(situationBlock);
  return parts.join('\n\n');
}
