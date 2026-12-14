import { difficultyFor } from '../logic/difficulty';
import { makeRequest, SAMPLE_LEGAL } from '../testing/fixtures';
import { buildMessages, buildMovePrompt, describeLegalMove, formatLegalMoves } from './move';

const beginner = difficultyFor('beginner');
const club = difficultyFor('club');
const expert = difficultyFor('expert');

describe('buildMovePrompt', () => {
  it('states the side, the move number and the FEN', () => {
    const prompt = buildMovePrompt(makeRequest(), expert);
    expect(prompt).toContain('You play White. It is your move: move 6, ply 11.');
    expect(prompt).toContain('FEN: rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  });

  it('gives the material balance at high difficulty', () => {
    expect(buildMovePrompt(makeRequest(), expert)).toContain(
      'Material: you 31 points, opponent 34 points, so you are 3 points down.',
    );
    expect(buildMovePrompt(makeRequest(), club)).toContain('Material:');
    expect(buildMovePrompt(makeRequest(), beginner)).not.toContain('Material:');
  });

  it('shows the recent moves, in move pairs', () => {
    const prompt = buildMovePrompt(makeRequest(), expert);
    expect(prompt).toContain('1. e4 e5 2. Nf3 Nc6 3. Bb5');
  });

  it('says so when there are no moves yet', () => {
    expect(buildMovePrompt(makeRequest({ memory: [] }), expert)).toContain('No moves yet.');
  });

  it('adds the mood sentence of the bot', () => {
    const tilted = buildMovePrompt(makeRequest({ mood: 'tilted' }), expert);
    expect(tilted).toContain('Your mood now: tilted.');
    expect(tilted).toContain('You are angry and tilted.');
    const calm = buildMovePrompt(makeRequest({ mood: 'calm' }), expert);
    expect(calm).toContain('You are calm.');
  });

  it('lists the legal moves for the hint level', () => {
    const low = buildMovePrompt(makeRequest(), beginner);
    expect(low).toContain('e2e4, g1f3, d2d4');
    expect(low).not.toContain('[capture');

    const high = buildMovePrompt(makeRequest(), expert);
    expect(high).toContain('- d1d8 Qxd8# [takes the queen, 9 points, checkmate]');
    expect(high).toContain('- f3e5 Nxe5+ [takes a pawn, 1 points, check]');
  });

  it('marks checks only from the middle levels up', () => {
    const casual = buildMovePrompt(makeRequest(), difficultyFor('casual'));
    expect(casual).toContain('[capture]');
    expect(casual).not.toContain('check]');

    const clubPrompt = buildMovePrompt(makeRequest(), club);
    expect(clubPrompt).toContain('[capture, checkmate]');
  });

  it('asks for the exact JSON shape', () => {
    const prompt = buildMovePrompt(makeRequest(), expert);
    expect(prompt).toContain('Return one JSON object, and nothing else: {"move":"e2e4"');
    expect(prompt).toContain('"say"');
    expect(prompt).toContain('"mood"');
    expect(prompt).toContain('"reason"');
  });

  it('mentions the retry error when there is one', () => {
    const prompt = buildMovePrompt(
      makeRequest({ retryNote: '"a1a8" is not one of the legal moves.' }),
      expert,
    );
    expect(prompt).toContain('YOUR LAST REPLY WAS NOT USED');
    expect(prompt).toContain('is not one of the legal moves');
  });
});

describe('describeLegalMove and formatLegalMoves', () => {
  it('gives only the UCI code at hint level 0', () => {
    expect(describeLegalMove(SAMPLE_LEGAL[3], 0)).toBe('f3e5');
  });

  it('adds the SAN name from level 1', () => {
    expect(describeLegalMove(SAMPLE_LEGAL[0], 1)).toBe('e2e4 e4');
    expect(describeLegalMove(SAMPLE_LEGAL[3], 1)).toBe('f3e5 Nxe5+ [capture]');
  });

  it('adds the captured value at level 3', () => {
    expect(describeLegalMove(SAMPLE_LEGAL[4], 3)).toContain('9 points');
  });

  it('formats the whole list', () => {
    expect(formatLegalMoves(SAMPLE_LEGAL, 0).split(', ')).toHaveLength(SAMPLE_LEGAL.length);
    expect(formatLegalMoves(SAMPLE_LEGAL, 2).split('\n')).toHaveLength(SAMPLE_LEGAL.length);
  });
});

describe('buildMessages', () => {
  it('returns a system message with the character and a user message with the board', () => {
    const messages = buildMessages(makeRequest(), expert);
    expect(messages).toHaveLength(2);
    expect(messages[0].role).toBe('system');
    expect(messages[1].role).toBe('user');
    expect(messages[0].content).toContain('THE RULES OF THE GAME');
    expect(messages[0].content).toContain('YOUR CHARACTER SHEET');
    expect(messages[0].content).toContain('Vera Vandal');
    expect(messages[1].content).toContain('YOUR LEGAL MOVES');
    expect(messages[1].content).toContain('FEN:');
  });
});
