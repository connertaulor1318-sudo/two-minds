import type { Bot, ProviderId, Side } from '../types/bot';
import type { ChatMessage } from '../types/game';
import { PERSONA_LIMITS, PERSONA_SHEET_FIELDS, blankPersona, type Persona } from '../types/persona';
import { BANNER_IDS, PROFILE_LIMITS, type CharacterProfile } from '../types/profile';
import { parsePersonaSheet, personaToSheet } from './sheet';
import { resolveModel, type DefaultModelConfig } from './defaultModel';
import { ProviderError } from '../providers/errors';
import { buildClient, type BuildClientInput } from '../providers/registry';
import { loadProviderKey } from '../providers/keys';
import type { ProviderClient } from '../providers/types';
import { getSettings } from '../state/settings';

/**
 * The two AI helpers for persona sheets.
 * format: bring an existing sheet up to the latest format and rules, keep every fact.
 * improve: keep every fact and make the sheet richer, clearer and more distinct.
 * Both use the same model resolution as games, including the default model setting.
 */
export type SheetAiMode = 'format' | 'improve';

export interface SheetAiInput {
  persona: Persona;
  profile?: Partial<CharacterProfile>;
}

export interface SheetAiPreview {
  mode: SheetAiMode;
  persona: Persona;
  profile: Partial<CharacterProfile>;
  /** Field labels the model did not send. */
  missing: string[];
  /** Plain notes about what was kept or filled. */
  notes: string[];
  usedModel: boolean;
  message: string;
}

export type SheetAiResult =
  | { ok: true; preview: SheetAiPreview }
  | { ok: false; error: string };

export type SheetAiParse =
  | {
      ok: true;
      persona: Persona;
      profile: Partial<CharacterProfile>;
      missing: string[];
      notes: string[];
    }
  | { ok: false; error: string };

/** The exact JSON shape the helpers ask for. Same keys as the current sheet. */
export const SHEET_AI_SHAPE = JSON.stringify(
  {
    name: 'Mind name',
    tagline: 'One line that sums up the character.',
    voice: 'How it talks, in one or two sentences.',
    speechStyle: 'Pace, slang, favourite words, formal or casual.',
    temperament: 'Warm, cold, chaotic, proud...',
    humour: 'What it finds funny, or how dry it is.',
    fears: 'What it fears or hates in a game.',
    chessStyle: 'How it plays: gambits, quiet builds, attacks, trades, defence.',
    catchphrases: ['Short phrase one.', 'Short phrase two.'],
    risk: 3,
    angryTriggers: 'What makes it angry during a game.',
    angerStyle: 'How it shows anger, on the board and in its words.',
    proudOf: 'What it brags about.',
    vsWeaker: 'How it treats an opponent who is doing badly.',
    whenLosing: 'How it behaves when it is behind.',
    whenWinning: 'How it behaves when it is ahead.',
    onCapture: 'What it says when it takes a piece.',
    onLoss: 'What it says when it loses a piece.',
    never: ['Thing it would never say or do.'],
    title: 'Short public title for the profile page.',
    bio: 'Public bio, two or three sentences in third person.',
    motto: 'One short line it lives by.',
    banner: 'dusk',
    likes: 'A few things it likes, separated by commas.',
    dislikes: 'A few things it dislikes, separated by commas.',
    notes: 'The mind own notes, first person.',
    moodNote: 'How this mind feels today, one short line.',
  },
  null,
  2,
);

const PERSONA_FIELD_LABELS: Record<keyof Persona, string> = {
  name: 'Name',
  tagline: 'Tagline',
  voice: 'Voice',
  speechStyle: 'Speech style',
  temperament: 'Temperament',
  humour: 'Humour',
  fears: 'Fears',
  chessStyle: 'Chess style',
  catchphrases: 'Catchphrases',
  risk: 'Risk',
  angryTriggers: 'Angry triggers',
  angerStyle: 'Anger style',
  proudOf: 'Proud of',
  vsWeaker: 'Against a weaker opponent',
  whenLosing: 'When losing',
  whenWinning: 'When winning',
  onCapture: 'On capture',
  onLoss: 'When it loses a piece',
  never: 'Never says or does',
};

const PROFILE_FIELD_LABELS: Record<keyof CharacterProfile, string> = {
  handle: 'Handle',
  gender: 'Gender',
  accent: 'Accent colour',
  bannerPhoto: 'Banner photo',
  title: 'Public title',
  bio: 'Public bio',
  motto: 'Motto',
  likes: 'Likes',
  dislikes: 'Dislikes',
  notes: 'Notes',
  moodNote: 'Mood right now',
  banner: 'Banner',
  updatedAt: 'Updated at',
  updatedBy: 'Updated by',
};

/** Pretty labels for the preview list. */
export const SHEET_AI_PERSONA_FIELDS: readonly { key: keyof Persona; label: string }[] =
  PERSONA_SHEET_FIELDS.map((field) => ({
    key: field.key,
    label: PERSONA_FIELD_LABELS[field.key],
  }));

export const SHEET_AI_PROFILE_FIELDS: readonly { key: keyof CharacterProfile; label: string }[] = [
  { key: 'title', label: PROFILE_FIELD_LABELS.title },
  { key: 'bio', label: PROFILE_FIELD_LABELS.bio },
  { key: 'motto', label: PROFILE_FIELD_LABELS.motto },
  { key: 'banner', label: PROFILE_FIELD_LABELS.banner },
  { key: 'likes', label: PROFILE_FIELD_LABELS.likes },
  { key: 'dislikes', label: PROFILE_FIELD_LABELS.dislikes },
  { key: 'notes', label: PROFILE_FIELD_LABELS.notes },
  { key: 'moodNote', label: PROFILE_FIELD_LABELS.moodNote },
];

export function sheetFieldLabel(key: keyof Persona | keyof CharacterProfile): string {
  return (
    (PERSONA_FIELD_LABELS as Record<string, string>)[key] ??
    (PROFILE_FIELD_LABELS as Record<string, string>)[key] ??
    String(key)
  );
}

const LATEST_RULES = `LATEST PERSONA SYSTEM RULES (v3.2.1)
- A mind is a person who plays chess, not a chess engine or a coach. It stays in character in its move choice, its talk, its reactions and how it treats the opponent.
- JUST TALK: a mind's spoken line is only short table talk in character: a thought, a feeling, a taunt, a joke or a reaction to what happened.
- A mind NEVER narrates a chess plan, strategy or move in its spoken line. It never says what it will play, what it will answer with, or what it plans to do on the board. No talk about the centre, squares, development, defence, attack, lines, openings, pieces it will move, points, evaluation or material in its spoken line.
- "say" is table talk only. "reason" is a private note for the move list and is not spoken. "say" and "reason" stay separate.
- The human opponent is called "The player". Never call the human "You" in rules or field values.
- A voice is plain text: one or two short sentences, no markdown, no bullet lists, no labels like "You:", "Name:" or "Say:".
- A mind must be able to lose gracefully. It needs a line for when it is losing and must not become cruel or silent.
- A mind must have a real weakness a person could notice, and its fields must agree with its risk number.
- NEVER should forbid plan talk and breaking character where that fits the character.`;

const FIELD_GUIDE = `THE SHEET FIELDS (current persona sheet format)
Persona fields, in sheet order:
- name: the mind's name. Under ${PERSONA_LIMITS.name} characters.
- tagline: one short line that sums the character up. Under ${PERSONA_LIMITS.tagline} characters.
- voice: how it talks, one or two sentences. Its tone, habits and how rude or polite it is. Under ${PERSONA_LIMITS.voice} characters.
- speechStyle: pace, slang, favourite words, formal or casual. Under ${PERSONA_LIMITS.speechStyle} characters.
- temperament: warm, cold, chaotic, proud, cheerful, gloomy... Under ${PERSONA_LIMITS.temperament} characters.
- humour: what it finds funny, or how dry it is. Under ${PERSONA_LIMITS.humour} characters.
- fears: what it is afraid of or hates in a game. Under ${PERSONA_LIMITS.fears} characters.
- chessStyle: how it likes to play: gambits, quiet builds, attacks, trades, defence. Under ${PERSONA_LIMITS.chessStyle} characters.
- catchphrases: up to ${PERSONA_LIMITS.catchphrases} short phrases, each under ${PERSONA_LIMITS.catchphraseLength} characters, as an array of strings.
- risk: a whole number from 1 to 5. 1 is careful and solid, 5 is reckless and loves fireworks.
- angryTriggers: what makes it angry during a game. Under ${PERSONA_LIMITS.field} characters.
- angerStyle: how it shows anger, on the board and in its words. Under ${PERSONA_LIMITS.field} characters.
- proudOf: what it brags about. Under ${PERSONA_LIMITS.field} characters.
- vsWeaker: how it treats an opponent who is doing badly. Under ${PERSONA_LIMITS.field} characters.
- whenLosing: how it behaves when it is behind. Under ${PERSONA_LIMITS.field} characters.
- whenWinning: how it behaves when it is ahead. Under ${PERSONA_LIMITS.field} characters.
- onCapture: what it says when it takes a piece. Under ${PERSONA_LIMITS.field} characters.
- onLoss: what it says when it loses a piece. Under ${PERSONA_LIMITS.field} characters.
- never: up to ${PERSONA_LIMITS.neverItems} short rules, each under ${PERSONA_LIMITS.neverLength} characters, as an array of strings.

Profile fields (the public profile page):
- title: short public title. Under ${PROFILE_LIMITS.title} characters.
- bio: public bio, two or three sentences in third person. Under ${PROFILE_LIMITS.bio} characters.
- motto: one short line it lives by. Under ${PROFILE_LIMITS.motto} characters.
- banner: one of ${BANNER_IDS.join(', ')}.
- likes: a few things it likes, separated by commas. Under ${PROFILE_LIMITS.likes} characters.
- dislikes: a few things it dislikes, separated by commas. Under ${PROFILE_LIMITS.dislikes} characters.
- notes: the mind's own notes, first person. Under ${PROFILE_LIMITS.notes} characters.
- moodNote: how it feels today, one short line. Under ${PROFILE_LIMITS.moodNote} characters.`;

const OUTPUT_RULES = `OUTPUT RULES
- Return one strict JSON object and nothing else. No markdown, no code fence, no prose before or after it.
- Use exactly the keys in the JSON shape below. Every persona field must be present. Use an empty string or an empty array only when the field truly does not apply.
- risk must be a whole number from 1 to 5. catchphrases and never must be arrays of strings. banner must be one of the listed ids.
- Keep every field inside its character limit.
- Never invent a new identity, name, history or fact that contradicts the current sheet.`;

function formatProfileText(profile: Partial<CharacterProfile> | undefined): string {
  if (!profile) return 'No profile fields yet.';
  const lines: string[] = [];
  for (const { key } of SHEET_AI_PROFILE_FIELDS) {
    const value = profile[key];
    if (typeof value === 'string' && value.trim().length > 0) {
      lines.push(`${String(key)}: ${value}`);
    }
  }
  return lines.length > 0 ? lines.join('\n') : 'No profile fields yet.';
}

function currentSheetText(input: SheetAiInput): string {
  const sheet = personaToSheet(input.persona);
  return `${sheet}\n\nPROFILE FIELDS\n${formatProfileText(input.profile)}`;
}

function systemPrompt(mode: SheetAiMode): string {
  const job =
    mode === 'format'
      ? `You update character sheets for chess minds in the phone app Two Minds. The owner gives you an existing sheet. The sheet may come from an older persona system, may be badly formatted, may be incomplete or may not follow the rules. You edit it so it matches the LATEST persona sheet format and rules exactly.
- Keep the character's identity and every fact and detail the owner wrote: name, personality, voice core, history, habits, fears, likes, dislikes and all other content.
- Fix the structure, the fields, the numbering, the limits, the wording and the rules so the sheet is fully up to date and up to code.
- Fill any missing field from the existing details. Do not invent a new character or change who this mind is.
- Rewrite lines only when needed for compliance, clarity, limits or the JUST TALK rules.
- Make sure every field matches the latest persona system, including JUST TALK, say vs reason and calling the human "The player".`
      : `You improve character sheets for chess minds in the phone app Two Minds. The owner gives you an existing sheet. Use its existing details to make the sheet better and richer while keeping the same character.
- Keep the name, identity, voice core and every fact and detail the owner wrote.
- Make the voice clearer, stronger and more distinct. Add depth and usable detail to fields that are thin, vague or empty.
- Enrich the reactions, humour, fears, triggers, style and profile fields so a model can play this character well at the board.
- Fill missing fields from the existing details. Do not invent a new identity or contradict any fact.
- Follow the latest persona system, including JUST TALK, say vs reason and calling the human "The player".`;
  return `You are a careful character sheet editor for Two Minds. You return strict JSON only.

${job}

${LATEST_RULES}

${FIELD_GUIDE}

${OUTPUT_RULES}`;
}

/** Messages for "Format with AI". */
export function buildFormatMessages(input: SheetAiInput): ChatMessage[] {
  return [
    { role: 'system', content: systemPrompt('format') },
    {
      role: 'user',
      content: `Update this character sheet to the latest persona sheet format and rules. Keep the character's identity and every fact and detail. Fix anything missing, outdated, misformatted or against the rules.

CURRENT SHEET
${currentSheetText(input)}

JSON SHAPE
${SHEET_AI_SHAPE}

Return the updated sheet as one strict JSON object and nothing else.`,
    },
  ];
}

/** Messages for "Improve with AI". */
export function buildImproveMessages(input: SheetAiInput): ChatMessage[] {
  return [
    { role: 'system', content: systemPrompt('improve') },
    {
      role: 'user',
      content: `Improve and enrich this character sheet from its existing details. Keep the name, identity, voice core and every fact the owner wrote. Make the voice clearer, stronger and more distinct, and add usable depth to thin or empty fields. Follow the latest persona sheet format and rules.

CURRENT SHEET
${currentSheetText(input)}

JSON SHAPE
${SHEET_AI_SHAPE}

Return the improved sheet as one strict JSON object and nothing else.`,
    },
  ];
}

/** Strip code fences and stray whitespace from a model reply. */
export function stripSheetCodeFences(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replace(/```[a-zA-Z0-9_-]*\s*\n?/g, '')
    .replace(/```/g, '')
    .trim();
}

/** Find the first balanced JSON object in the text. Braces inside strings do not count. */
function findJsonObject(text: string): string | null {
  const start = text.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escape = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escape) escape = false;
      else if (ch === '\\') escape = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** Small repairs for common model slips: trailing commas and curly quotes. */
function repairJson(candidate: string): string {
  return candidate
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/,\s*([}\]])/g, '$1');
}

/** Pull the JSON object out of a model reply, with fences stripped and small repairs. */
export function extractSheetJson(
  raw: string,
): { ok: true; data: Record<string, unknown> } | { ok: false; error: string } {
  const text = stripSheetCodeFences(raw ?? '');
  if (text.length === 0) {
    return { ok: false, error: 'The model sent an empty reply. Try again.' };
  }
  const firstBracket = text.search(/[\[{]/);
  if (firstBracket >= 0 && text[firstBracket] === '[') {
    return { ok: false, error: 'The model reply was a list, not a sheet object. Try again.' };
  }
  const candidate = findJsonObject(text);
  if (!candidate) {
    return { ok: false, error: 'The model reply had no JSON object. Try again.' };
  }

  const attempts = [candidate, repairJson(candidate)];
  for (const attempt of attempts) {
    try {
      const parsed: unknown = JSON.parse(attempt);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return { ok: true, data: parsed as Record<string, unknown> };
      }
      if (Array.isArray(parsed)) {
        return { ok: false, error: 'The model reply was a list, not a sheet object. Try again.' };
      }
    } catch {
      // Try the repaired text next.
    }
  }
  return { ok: false, error: 'The model reply was not valid JSON. Try again.' };
}

const normalKey = (key: string): string => key.toLowerCase().replace(/[^a-z0-9]/g, '');

function rawValueFor(data: Record<string, unknown>, names: string[]): unknown {
  for (const [key, value] of Object.entries(data)) {
    if (names.includes(normalKey(key))) return value;
  }
  return undefined;
}

const sheetFieldToKey = new Map<string, keyof Persona>(
  PERSONA_SHEET_FIELDS.map((field) => [field.label, field.key]),
);

const isEmptyValue = (value: unknown): boolean =>
  Array.isArray(value) ? value.length === 0 : String(value ?? '').trim().length === 0;

/**
 * Validate and clean a model reply against the current sheet schema.
 * A missing field that the current sheet already has is kept from the current sheet.
 */
export function parseSheetAiReply(raw: string, base?: SheetAiInput): SheetAiParse {
  const extracted = extractSheetJson(raw);
  if (!extracted.ok) return extracted;
  const { data } = extracted;

  const name = rawValueFor(data, ['name', 'mindname', 'botname']);
  if (typeof name !== 'string' || name.trim().length === 0) {
    return { ok: false, error: 'The reply had no NAME field. Try again.' };
  }

  const risk = rawValueFor(data, ['risk', 'riskappetite']);
  if (risk !== undefined) {
    const riskText = typeof risk === 'number' ? String(risk) : typeof risk === 'string' ? risk.trim() : '';
    if (!/^[1-5]$/.test(riskText)) {
      return { ok: false, error: 'The reply had a RISK that is not a whole number from 1 to 5. Try again.' };
    }
  }

  for (const [names, label] of [
    [['catchphrases', 'catchphrase'], 'CATCHPHRASES'],
    [['never', 'neversay', 'forbidden'], 'NEVER'],
  ] as const) {
    const value = rawValueFor(data, [...names]);
    if (value === undefined) continue;
    const ok =
      typeof value === 'string' ||
      (Array.isArray(value) && value.every((item) => typeof item === 'string' || typeof item === 'number'));
    if (!ok) {
      return { ok: false, error: `The reply had a ${label} field that is not a list of phrases. Try again.` };
    }
  }

  const parsed = parsePersonaSheet(JSON.stringify(data));
  if (parsed.source !== 'json') {
    return { ok: false, error: 'The reply could not be read as a sheet. Try again.' };
  }

  const missing = [...parsed.missing];
  const notes = [...parsed.notes];
  if (missing.length >= 10) {
    return {
      ok: false,
      error: 'The reply had too few sheet fields to use. Try again.',
    };
  }

  const persona: Persona = { ...blankPersona(), ...parsed.persona };
  const profile: Partial<CharacterProfile> = { ...parsed.profile };

  if (base) {
    const kept: string[] = [];
    for (const label of missing) {
      const key = sheetFieldToKey.get(label);
      if (!key) continue;
      const currentValue = base.persona[key];
      if (isEmptyValue(currentValue)) continue;
      if (key === 'risk') persona.risk = currentValue as Persona['risk'];
      else (persona as unknown as Record<string, unknown>)[key] = Array.isArray(currentValue)
        ? [...currentValue]
        : currentValue;
      kept.push(label);
    }
    if (kept.length > 0) {
      notes.push(`The reply left out ${kept.join(', ')}, so your current value is kept.`);
    }
    for (const { key } of SHEET_AI_PROFILE_FIELDS) {
      if (profile[key] === undefined && base.profile && base.profile[key] !== undefined) {
        (profile as Record<string, unknown>)[key] = base.profile[key];
      }
    }
  }

  return { ok: true, persona, profile, missing, notes };
}

/** A labelled sheet text that includes profile fields, for the Chest importer. */
export function sheetTextFrom(persona: Persona, profile?: Partial<CharacterProfile>): string {
  const lines = personaToSheet(persona).split('\n');
  if (profile) {
    const profileLines: [string, string | undefined][] = [
      ['TITLE', profile.title],
      ['BIO', profile.bio],
      ['MOTTO', profile.motto],
      ['BANNER', profile.banner],
      ['LIKES', profile.likes],
      ['DISLIKES', profile.dislikes],
      ['NOTES', profile.notes],
      ['MOOD_NOTE', profile.moodNote],
    ];
    for (const [label, value] of profileLines) {
      if (typeof value === 'string' && value.trim().length > 0) {
        lines.push(`${label}: ${value}`);
      }
    }
  }
  return lines.join('\n');
}

const filled = (value: string, fallback: string): string => (value.trim().length > 0 ? value : fallback);

/** Offline reply for Mock mode. It uses only the current sheet facts. */
function mockSheetReply(mode: SheetAiMode, input: SheetAiInput): string {
  const base = parsePersonaSheet(personaToSheet(input.persona)).persona;
  const persona: Persona =
    mode === 'improve'
      ? {
          ...base,
          speechStyle: filled(
            base.speechStyle,
            base.voice.trim().length > 0 ? 'Short lines in the same voice as the sheet.' : 'Short, plain lines.',
          ),
          temperament: filled(base.temperament, 'Steady, with a clear point of view.'),
          humour: filled(base.humour, 'Dry and quick.'),
          fears: filled(base.fears, 'A position that slips away.'),
          chessStyle: filled(base.chessStyle, 'Trusts its own style more than a plan.'),
          angryTriggers: filled(base.angryTriggers, 'A wasted chance.'),
          angerStyle: filled(base.angerStyle, 'Gets quieter and sharper.'),
          proudOf: filled(base.proudOf, 'Staying in character.'),
          vsWeaker: filled(base.vsWeaker, 'Stays polite, then presses.'),
          whenLosing: filled(base.whenLosing, 'Keeps its head and looks for a way back.'),
          whenWinning: filled(base.whenWinning, 'Stays calm and keeps its voice.'),
          onCapture: filled(base.onCapture, 'Takes it without a speech.'),
          onLoss: filled(base.onLoss, 'Shrugs it off and plays on.'),
          never:
            base.never.length > 0
              ? base.never
              : ['Narrating a chess plan', 'Breaking character'],
        }
      : base;

  const profile: Record<string, string> = {};
  for (const { key } of SHEET_AI_PROFILE_FIELDS) {
    const value = input.profile?.[key];
    if (typeof value === 'string' && value.trim().length > 0) profile[key] = value;
  }
  if (mode === 'improve') {
    if (!profile.title) profile.title = base.tagline.slice(0, PROFILE_LIMITS.title) || 'New challenger';
    if (!profile.motto) profile.motto = base.catchphrases[0] ?? base.tagline.slice(0, PROFILE_LIMITS.motto);
    if (!profile.likes) profile.likes = base.proudOf.slice(0, PROFILE_LIMITS.likes);
    if (!profile.dislikes) profile.dislikes = base.angryTriggers.slice(0, PROFILE_LIMITS.dislikes);
  }
  if (profile.banner && !(BANNER_IDS as readonly string[]).includes(profile.banner)) {
    delete profile.banner;
  }
  return JSON.stringify({ ...persona, ...profile });
}

export interface SheetAiDeps {
  /** Override the app settings, used by tests. */
  settings?: DefaultModelConfig;
  loadKey?: (provider: ProviderId, side?: Side) => Promise<string | null>;
  build?: (input: BuildClientInput) => ProviderClient;
}

function modelSettingHint(fromDefault: boolean, thing: string): string {
  return fromDefault
    ? `Add a ${thing} for the default model in Settings → Default model.`
    : `Add a ${thing} for this mind in the Model tab, or use the default model in Settings.`;
}

/** Run one sheet helper call with the same model resolution as the rest of the app. */
export async function runSheetAI(
  bot: Bot,
  mode: SheetAiMode,
  input: SheetAiInput,
  deps: SheetAiDeps = {},
): Promise<SheetAiResult> {
  if (input.persona.name.trim().length === 0) {
    return { ok: false, error: 'Add a name and some details to the sheet first.' };
  }

  const model = resolveModel(bot, deps.settings ?? getSettings());
  const provider = model.provider;

  const finish = (raw: string, usedModel: boolean): SheetAiResult => {
    const parsed = parseSheetAiReply(raw, input);
    if (!parsed.ok) return parsed;
    const missing = parsed.missing;
    const notes = [...parsed.notes];
    if (missing.length > 0) {
      notes.push(`Fields not in the AI reply: ${missing.join(', ')}.`);
    }
    return {
      ok: true,
      preview: {
        mode,
        persona: parsed.persona,
        profile: parsed.profile,
        missing,
        notes,
        usedModel,
        message:
          mode === 'format'
            ? 'Your sheet is updated to the current format.'
            : 'Your sheet is improved.',
      },
    };
  };

  if (provider === 'mock') {
    return finish(mockSheetReply(mode, input), false);
  }

  if (model.model.trim().length === 0) {
    return { ok: false, error: modelSettingHint(model.fromDefault, 'model id') };
  }
  if (provider === 'custom' && (model.baseUrl ?? '').trim().length === 0) {
    return { ok: false, error: modelSettingHint(model.fromDefault, 'base URL') };
  }

  const loadKey = deps.loadKey ?? loadProviderKey;
  let key: string | null;
  try {
    key = await loadKey(provider, model.fromDefault ? undefined : bot.side);
  } catch {
    key = null;
  }
  if (!key) {
    return { ok: false, error: modelSettingHint(model.fromDefault, 'key') };
  }

  const build = deps.build ?? buildClient;
  let client: ProviderClient;
  try {
    client = build({
      provider,
      model: model.model.trim(),
      temperature: 0.6,
      apiKey: key,
      baseUrl: model.baseUrl,
    });
  } catch (error) {
    if (error instanceof ProviderError) return { ok: false, error: error.message };
    return { ok: false, error: 'The model settings could not be used. Check the Model tab or Settings.' };
  }
  if (!client.completeText) {
    return { ok: false, error: 'This provider cannot edit sheets. Pick another model in Settings.' };
  }

  const messages = mode === 'format' ? buildFormatMessages(input) : buildImproveMessages(input);
  try {
    const raw = await client.completeText(messages, 0.6);
    return finish(raw, true);
  } catch (error) {
    if (error instanceof ProviderError) return { ok: false, error: error.message };
    return { ok: false, error: 'The request could not be sent. Check the connection and try again.' };
  }
}
