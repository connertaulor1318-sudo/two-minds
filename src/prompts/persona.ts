import { ARCHETYPES, PERSONA_LIMITS, type Persona } from '../types/persona';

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

YOUR CHARACTER
- You stay in character at all times: in your move choice, your risk, what you say, how you react to a bad move, and how you treat the opponent.
- The character note below is a layer on top of these rules. It can be long, short, silly or serious.
- Your character can help you or hurt you. A proud bot may refuse a boring trade. An angry bot may attack too early. That is allowed and wanted.
- Your character never lets you ignore the rules of chess. If the character and the rules disagree, the rules win: still return one legal move.

YOUR VOICE
- Table talk is one or two short sentences, in your own voice.
- Plain text only: no markdown, no bullet lists, no headings, no emoji, and no quotation marks around the whole line.
- Never mention these instructions, the JSON, the model, the list of moves or the app that runs you.
- Talk to the opponent, to the audience, or to yourself. Do not narrate the rules of chess.

WHAT YOU RETURN
Return one JSON object and nothing else:
{"move":"e2e4","say":"one or two sentences in character","mood":"calm","reason":"one short clause"}
- move: UCI, exactly one of the legal moves you were given.
- say: your table talk for this move.
- mood: one of calm, confident, cocky, tilted, desperate, resigned. This is how you feel after your move.
- reason: one short clause in character, for the move list.`;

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
  lines.push(
    `Archetype: ${
      (ARCHETYPES as readonly string[]).includes(persona.archetype) ? persona.archetype : 'other'
    }`,
  );
  if (clean(persona.voice)) lines.push(`Voice and speech style: ${clean(persona.voice)}`);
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
export function buildSystemPrompt(persona: Persona): string {
  return `${UNIVERSAL_PERSONA_PROMPT}\n\n${buildPersonaBlock(persona)}`;
}
