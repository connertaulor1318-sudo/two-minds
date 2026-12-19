import type { GameArchive } from '../types/archive';
import { HUMAN_ID, otherSide } from '../types/bot';

type Finish = Pick<GameArchive, 'bots' | 'winner' | 'resigned' | 'result'>;

export function outcome({ bots: { white, black }, winner, resigned, result }: Finish) {
  const side = winner ?? (resigned && otherSide(resigned));
  if (!side) {
    const stopped = result?.startsWith('Game stopped');
    return { variant: stopped ? 'stopped' : 'draw', title: stopped ? 'Game stopped' : 'Draw', portraits: [white, black] };
  }
  const victor = side === 'w' ? white : black;
  const lost = (side === 'w' ? black : white).id === HUMAN_ID;
  return {
    variant: lost ? 'loss' : 'win',
    title: lost ? 'You lose' : victor.id === HUMAN_ID ? 'You win' : `${victor.persona.name} wins`,
    portraits: [victor],
  };
}
