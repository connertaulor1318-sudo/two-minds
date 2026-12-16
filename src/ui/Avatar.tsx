import { Image, StyleSheet, Text, View } from 'react-native';
import type { AvatarChoice } from '../types/bot';
import { MONOGRAM_FILL } from '../design/tokens';

/** Up to two letters for a mind's monogram. */
export function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

interface Props {
  avatar: AvatarChoice;
  name: string;
  size?: number;
}

/** A mind's picture: initials on a colour, or the player's own photo. */
export function Monogram({ avatar, name, size = 44 }: Props) {
  if (avatar.kind === 'photo') {
    return (
      <Image
        source={{ uri: avatar.uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        accessibilityLabel={`${name} photo`}
      />
    );
  }
  const fontSize = Math.max(10, Math.round(size * 0.38));
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: MONOGRAM_FILL[avatar.color],
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={[styles.initials, { fontSize, lineHeight: Math.round(fontSize * 1.15) }]} numberOfLines={1}>
        {initialsFor(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  initials: {
    color: '#FFFFFF',
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});
