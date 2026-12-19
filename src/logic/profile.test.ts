import {
  autoProfile,
  buildProfileMessages,
  clipProfilePatch,
  mergeProfilePatch,
  offlineSelfUpdate,
  parseProfileReply,
  profileForSave,
  withPlayerEdit,
} from './profile';
import { blankProfile } from '../types/profile';
import { TEST_PERSONA } from '../testing/fixtures';

describe('character profile generation', () => {
  it('builds a full local profile from the persona alone', () => {
    const profile = autoProfile(TEST_PERSONA);
    expect(profile.title.length).toBeGreaterThan(0);
    expect(profile.bio).toContain('Test Mind');
    expect(profile.motto.length).toBeGreaterThan(0);
    expect(profile.moodNote.length).toBeGreaterThan(0);
    expect(['dusk', 'marble', 'checker', 'flame', 'frost', 'laurel']).toContain(profile.banner);
    expect(profile.updatedBy).toBe('ai');
  });
});

describe('profile replies', () => {
  it('reads a JSON profile reply with prose around it', () => {
    const raw =
      'Here you go:\n```json\n{"title":"The Clockwork Duelist","bio":"Calm and sharp.","motto":"Ticks win games.","likes":"clocks, open files","dislikes":"noise","notes":"I like this board.","moodNote":"Ready.","banner":"frost"}\n```';
    const patch = parseProfileReply(raw);
    expect(patch.title).toBe('The Clockwork Duelist');
    expect(patch.banner).toBe('frost');
    expect(patch.likes).toBe('clocks, open files');
  });

  it('ignores junk and unknown banners', () => {
    expect(parseProfileReply('no json here')).toEqual({});
    expect(parseProfileReply('{"title":"A","banner":"unicorn"}')).toEqual({ title: 'A' });
  });

  it('cuts long fields to the profile limits', () => {
    const patch = clipProfilePatch({ title: 'x'.repeat(200), bio: 'y'.repeat(900) });
    expect((patch.title ?? '').length).toBeLessThanOrEqual(48);
    expect((patch.bio ?? '').length).toBeLessThanOrEqual(420);
  });

  it('merges a patch over the auto profile', () => {
    const profile = mergeProfilePatch(undefined, TEST_PERSONA, { title: 'New title', banner: 'laurel' });
    expect(profile.title).toBe('New title');
    expect(profile.banner).toBe('laurel');
    expect(profile.bio.length).toBeGreaterThan(0);
  });

  it('keeps manual profile edits on save and only auto-writes a blank profile', () => {
    const edited = withPlayerEdit(blankProfile(), { title: 'My own title', banner: 'frost' });
    expect(edited.updatedBy).toBe('player');
    const saved = profileForSave(edited, TEST_PERSONA);
    expect(saved.title).toBe('My own title');
    expect(saved.banner).toBe('frost');
    expect(profileForSave(undefined, TEST_PERSONA).bio.length).toBeGreaterThan(0);
  });
});

describe('profile self-update', () => {
  it('writes a diary line and a mood after a win', () => {
    const before = blankProfile();
    const after = offlineSelfUpdate(before, TEST_PERSONA, {
      outcome: 'win',
      opponentName: 'Dusk',
      result: 'Test Mind wins by checkmate.',
      moves: 32,
    });
    expect(after.notes).toContain('Beat Dusk after 32 moves.');
    expect(after.moodNote.length).toBeGreaterThan(0);
    expect(after.updatedBy).toBe('ai');
    expect(after.banner).toBe(before.banner);
  });

  it('writes a neutral diary line after a draw, not the losing reaction', () => {
    const after = offlineSelfUpdate(blankProfile(), TEST_PERSONA, {
      outcome: 'draw',
      opponentName: 'Dusk',
      result: 'Draw.',
      moves: 40,
    });
    expect(after.notes).toContain('Drew with Dusk after 40 moves. A fair split.');
    expect(after.notes).not.toContain(TEST_PERSONA.whenLosing);
  });

  it('keeps old notes under the new line and stays inside the limit', () => {
    const before = { ...blankProfile(), notes: 'Old note.', banner: 'flame' as const };
    const after = offlineSelfUpdate(before, TEST_PERSONA, {
      outcome: 'loss',
      opponentName: 'Dusk',
      result: 'Dusk wins.',
      moves: 20,
      tournamentName: 'Cup',
    });
    expect(after.notes).toContain('Lost to Dusk in Cup after 20 moves.');
    expect(after.notes).toContain('Old note.');
    expect(after.notes.length).toBeLessThanOrEqual(600);
    expect(after.banner).toBe('flame');
  });

  it('builds a profile prompt with the JSON shape', () => {
    const messages = buildProfileMessages({
      bot: {
        persona: TEST_PERSONA,
        profile: blankProfile(),
        elo: 1200,
        record: { games: 0, wins: 0, losses: 0, draws: 0 },
      },
      mode: 'generate',
    });
    expect(messages).toHaveLength(2);
    expect(messages[1].content).toContain('"banner"');
    expect(messages[1].content).toContain('"title"');
    expect(messages[1].content).toContain('Test Mind');
  });
});
