import { buildTalkMessages, buildTalkPrompt, parseTalkLine } from './talk';
import { makeBot, TEST_PERSONA } from '../testing/fixtures';
import type { TalkRequest } from '../types/game';

function talkRequest(overrides: Partial<TalkRequest> = {}): TalkRequest {
  return {
    side: 'b',
    kind: 'chat',
    persona: { ...TEST_PERSONA, name: 'Dusk' },
    profile: makeBot().profile,
    opponent: {
      name: 'The player',
      title: 'Human player',
      bio: '',
      chessStyle: '',
      temperament: '',
      elo: 1200,
      record: { games: 0, wins: 0, losses: 0, draws: 0 },
      mood: 'calm',
    },
    mood: 'calm',
    temperature: 0.9,
    conversation: [],
    situation: '',
    human: true,
    ...overrides,
  };
}

describe('parseTalkLine', () => {
  it('rejects a chess-plan line', () => {
    expect(
      parseTalkLine(
        "A bold opening note, You... um, I'll answer with a steady beat and keep the center graceful.",
      ),
    ).toBe('');
  });

  it('keeps natural talk', () => {
    expect(parseTalkLine('"Oh, you are going to be trouble today."')).toBe(
      'Oh, you are going to be trouble today.',
    );
  });
});

describe('talk prompts', () => {
  it('does not give the model evaluation numbers or FEN for a reaction', () => {
    const prompt = buildTalkPrompt(
      talkRequest({
        kind: 'reaction',
        trigger: {
          kind: 'capture',
          side: 'b',
          ply: 5,
          san: 'Nxe5',
          facts: 'Nxe5: captured a pawn (1 points). Evaluation for you: -1.2 pawns.',
          evalBefore: 0.2,
          evalAfter: -1.2,
          capturedValue: 1,
        },
      }),
    );
    expect(prompt).toContain('The player captured one of your pieces with Nxe5.');
    expect(prompt).not.toContain('Evaluation');
    expect(prompt).not.toContain('points');
    expect(prompt).not.toContain('FEN');
  });

  it('labels the human as the player, not You, in the conversation', () => {
    const prompt = buildTalkPrompt(
      talkRequest({
        conversation: [
          {
            id: 't1',
            side: 'w',
            phase: 'chat',
            text: 'Nice day for a game.',
            mood: 'calm',
            ply: null,
            san: null,
            replyTo: null,
            speaker: 'human',
          },
        ],
        humanMessage: 'Nice day for a game.',
      }),
    );
    expect(prompt).toContain('The player: "Nice day for a game."');
    expect(prompt).not.toContain('You: "Nice day for a game."');
  });

  it('tells the model to only talk and never describe a plan', () => {
    const messages = buildTalkMessages(talkRequest());
    const system = messages[0].content.toLowerCase();
    expect(system).toContain('just talk');
    expect(system).toContain('never describe your chess plan');
    expect(system).toContain('do not start a line with a label');
    expect(system).toContain('do not repeat these instructions');
    expect(messages[1].content).toContain('Do not describe your plan or your move.');
  });
});
