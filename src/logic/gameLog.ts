import type { GameArchive } from '../types/archive';
import type { MoveSource } from '../types/game';

const SOURCE_TEXT: Record<MoveSource, string> = {
  model: 'model',
  retry: 'model, second try',
  blunder: 'blunder',
  fallback: 'fallback',
  resign: 'resign',
  manual: 'played by hand',
};

const sourceText = (source: MoveSource): string => SOURCE_TEXT[source] ?? source;

/** The whole game as plain text, ready for the phone's share sheet. */
export function buildLogText(archive: GameArchive): string {
  const { white, black } = archive.bots;
  const lines: string[] = [];
  lines.push('Two Minds — game log');
  lines.push(`White: ${white.persona.name} (risk ${white.persona.risk})`);
  lines.push(`Black: ${black.persona.name} (risk ${black.persona.risk})`);
  lines.push(`Result: ${archive.result ?? 'not finished yet'}`);
  if (archive.elo) {
    lines.push(
      `Elo: ${white.persona.name} ${archive.elo.whiteBefore} → ${archive.elo.whiteAfter}; ${black.persona.name} ${archive.elo.blackBefore} → ${archive.elo.blackAfter}`,
    );
  }
  lines.push(`This game made ${archive.callCount} model ${archive.callCount === 1 ? 'call' : 'calls'}.`);
  lines.push('');

  if (archive.moves.length === 0) {
    lines.push('No moves yet.');
  } else {
    for (const move of archive.moves) {
      const bot = move.side === 'w' ? white : black;
      const number = Math.ceil(move.ply / 2);
      const label = move.side === 'w' ? `${number}.` : `${number}...`;
      lines.push(`${label} ${move.san}  —  ${bot.persona.name}, ${move.moodAfter}, ${sourceText(move.source)}`);
      if (move.say.trim().length > 0) lines.push(`   "${move.say.trim()}"`);
      if (move.reason.trim().length > 0) lines.push(`   reason: ${move.reason.trim()}`);
    }
  }

  if (archive.conversation && archive.conversation.length > 0) {
    lines.push('');
    lines.push('Conversation');
    for (const line of archive.conversation) {
      const bot = line.side === 'w' ? white : black;
      lines.push(`${bot.persona.name}: "${line.text}"`);
    }
  }

  if (archive.postGame) {
    lines.push('');
    lines.push('After the game');
    if (archive.postGame.w.trim().length > 0) {
      lines.push(`${white.persona.name}: ${archive.postGame.w}`);
    }
    if (archive.postGame.b.trim().length > 0) {
      lines.push(`${black.persona.name}: ${archive.postGame.b}`);
    }
  }

  return lines.join('\n');
}

/** A short title for the log screen and the share sheet. */
export function logTitle(archive: GameArchive): string {
  return `${archive.bots.white.persona.name} vs ${archive.bots.black.persona.name}`;
}
