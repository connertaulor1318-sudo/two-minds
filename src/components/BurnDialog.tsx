import { StyleSheet, Text, View } from 'react-native';
import type { Bot } from '../types/bot';
import { S, TYPE, type Palette } from '../design/tokens';
import { useStyles } from '../state/theme';
import { Button } from '../ui/Button';
import { Dialog } from '../ui/Overlay';

interface Props {
  mind: Bot | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/** The burn disclaimer. It must be answered before a mind is deleted. */
export function BurnDialog({ mind, onCancel, onConfirm }: Props) {
  const styles = useStyles(makeStyles);
  const name = mind?.persona.name ?? 'This mind';
  return (
    <Dialog visible={mind !== null} title="Burn this mind?" onClose={onCancel}>
      <Text style={styles.text}>
        {name} will be burned. This permanently deletes the mind, its profile, its Elo and its
        history. It cannot be undone.
      </Text>
      <View style={styles.buttons}>
        <Button
          label="I understand. Now burn them!"
          variant="danger"
          wrapLabel
          onPress={onConfirm}
          style={styles.full}
        />
        <Button label="Cancel" onPress={onCancel} style={styles.full} />
      </View>
    </Dialog>
  );
}

const makeStyles = (_colors: Palette) =>
  StyleSheet.create({
    text: { ...TYPE.body, color: _colors.textMuted },
    buttons: { gap: S.sm, marginTop: S.xs },
    full: { width: '100%' },
  });
