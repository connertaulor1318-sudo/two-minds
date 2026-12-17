import type { Bot } from '../types/bot';
import type { LegalMove, MoveRequest } from '../types/game';
import type { Persona } from '../types/persona';
import { difficultyFor } from '../logic/difficulty';
import { createMind } from '../state/minds';
import { START_ELO } from '../logic/elo';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** A plain test mind. It is not a built-in persona and is used only by tests. */
export const TEST_PERSONA: Persona = {
  name: 'Test Mind',
  tagline: 'A mind for the test bench.',
  voice: 'Short, plain sentences.',
  speechStyle: '',
  temperament: '',
  humour: '',
  fears: '',
  chessStyle: '',
  catchphrases: ['Next.', 'Noted.'],
  risk: 3,
  angryTriggers: 'A wasted tempo.',
  angerStyle: 'Gets quiet.',
  proudOf: 'Clean play.',
  vsWeaker: 'Calm.',
  whenLosing: 'Keeps trying.',
  whenWinning: 'Stays calm.',
  onCapture: 'Taken.',
  onLoss: 'Noted.',
  never: ['Giving up'],
};

export const SAMPLE_LEGAL: LegalMove[] = [
  { uci: 'e2e4', san: 'e4', capture: false, check: false, promotion: false, capturedValue: 0 },
  { uci: 'g1f3', san: 'Nf3', capture: false, check: false, promotion: false, capturedValue: 0 },
  { uci: 'd2d4', san: 'd4', capture: false, check: false, promotion: false, capturedValue: 0 },
  { uci: 'f3e5', san: 'Nxe5+', capture: true, check: true, promotion: false, capturedValue: 1 },
  { uci: 'd1d8', san: 'Qxd8#', capture: true, check: true, promotion: false, capturedValue: 9 },
];

export function makeRequest(overrides: Partial<MoveRequest> = {}): MoveRequest {
  return {
    side: 'w',
    ply: 11,
    fen: START_FEN,
    mood: 'calm',
    legal: SAMPLE_LEGAL,
    material: { own: 31, theirs: 34 },
    memory: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'],
    hintLevel: 3,
    persona: TEST_PERSONA,
    temperature: 0.9,
    tableTalk: [],
    conversation: [],
    ...overrides,
  };
}

export function makeBot(overrides: Partial<Bot> = {}): Bot {
  const mind = createMind({
    id: 'test-mind',
    persona: { ...TEST_PERSONA },
    difficulty: difficultyFor('club'),
    elo: START_ELO,
  });
  return {
    ...mind,
    ...overrides,
    persona: overrides.persona ?? mind.persona,
    difficulty: overrides.difficulty ?? mind.difficulty,
    record: overrides.record ?? mind.record,
    profile: overrides.profile ?? mind.profile,
  };
}
