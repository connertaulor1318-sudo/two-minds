import type { Bot } from '../types/bot';
import type { LegalMove, MoveRequest } from '../types/game';
import { difficultyFor } from '../logic/difficulty';
import { createDefaultBots, VERA_PERSONA } from '../presets/bots';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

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
    persona: VERA_PERSONA,
    temperature: 0.7,
    tableTalk: [],
    ...overrides,
  };
}

export function makeBot(overrides: Partial<Bot> = {}): Bot {
  const base = createDefaultBots();
  return { ...base.white, difficulty: difficultyFor('club'), ...overrides };
}
