import { StyleSheet, Text, View } from 'react-native';
import type { Bot, Mood } from '../types/bot';
import { useStyles } from '../state/theme';
import type { Palette } from '../theme';
import { Avatar } from './Avatar';
import { MoodBadge } from './MoodBadge';
import { ThinkingDots } from './ThinkingDots';

interface Props {
  bot: Bot;
  mood: Mood;
  active: boolean;
  thinking: boolean;
  material: number;
  opponentMaterial: number;
  align: 'left' | 'right';
}

export function SideHeader({
  bot,
  mood,
  active,
  thinking,
  material,
  opponentMaterial,
  align,
}: Props) {
  const styles = useStyles(makeStyles);
  const diff = material - opponentMaterial;
  const right = align === 'right';
  return (
    <View style={[styles.card, active && styles.activeCard, right && styles.rightCard]}>
      <Avatar avatar={bot.avatar} size={42} highlight={active} />
      <View style={[styles.body, right && { alignItems: 'flex-end' }]}>
        <View style={[styles.nameRow, right && { flexDirection: 'row-reverse' }]}>
          <Text style={styles.name} numberOfLines={1}>
            {bot.persona.name}
          </Text>
          <Text style={styles.side}>{bot.side === 'w' ? 'WHITE' : 'BLACK'}</Text>
        </View>
        <View style={[styles.meta, right && { flexDirection: 'row-reverse' }]}>
          <MoodBadge mood={mood} small />
          <Text style={[styles.material, diff > 0 && styles.materialUp]}>
            {diff === 0 ? 'even' : diff > 0 ? `+${diff}` : `${diff}`}
          </Text>
          <ThinkingDots active={thinking} />
        </View>
      </View>
    </View>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    card: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: colors.panel,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.line,
      padding: 10,
    },
    activeCard: { borderColor: colors.gold },
    rightCard: { flexDirection: 'row-reverse' },
    body: { flex: 1, gap: 4 },
    nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    name: { color: colors.text, fontSize: 14, fontWeight: '700', flexShrink: 1 },
    side: { color: colors.textDim, fontSize: 9, letterSpacing: 1, fontWeight: '700' },
    meta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    material: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },
    materialUp: { color: colors.good },
  });
