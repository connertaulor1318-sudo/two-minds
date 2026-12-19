import { useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import type { Bot } from '../types/bot';
import type { Persona } from '../types/persona';
import type { CharacterProfile } from '../types/profile';
import {
  SHEET_AI_PERSONA_FIELDS,
  SHEET_AI_PROFILE_FIELDS,
  type SheetAiMode,
  type SheetAiPreview,
} from '../logic/sheetAI';
import { useColors, useStyles } from '../state/theme';
import { S, TYPE, type Palette } from '../design/tokens';
import { Button } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { Sheet } from '../ui/Overlay';
import { HelperPicker } from './HelperPicker';
import { runSelectedSheet } from '../logic/selectedSheet';
import type { HelperModel } from '../state/helperModels';

interface Props {
  bot: Bot;
  persona: Persona;
  profile?: Partial<CharacterProfile>;
  /** Called only when the owner presses "Use this sheet". */
  onApply: (next: { persona: Persona; profile: Partial<CharacterProfile> }) => void;
}

type Status = 'idle' | 'loading' | 'preview' | 'error';

const textOf = (value: unknown): string => {
  if (Array.isArray(value)) return value.filter((item) => String(item).length > 0).join('; ');
  return typeof value === 'string' ? value : '';
};

const showValue = (value: string): string => (value.trim().length > 0 ? value : 'Empty');

/**
 * The two AI helpers for a persona sheet.
 * Both start from the current sheet. The result is shown first and applied only on confirm.
 */
export function SheetAI({ bot, persona, profile, onApply }: Props) {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<SheetAiMode | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [proposal, setProposal] = useState<SheetAiPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const runRef = useRef(0);

  const busy = status === 'loading';

  const close = () => {
    runRef.current += 1;
    setMode(null);
    setStatus('idle');
    setProposal(null);
    setError(null);
  };

  const start = async (nextMode: SheetAiMode, choice: HelperModel) => {
    if (busy) return;
    const run = runRef.current + 1;
    runRef.current = run;
    setMode(nextMode);
    setStatus('loading');
    setProposal(null);
    setError(null);
    const result = await runSelectedSheet(bot, nextMode, { persona, profile }, choice);
    if (runRef.current !== run) return;
    if (result.ok) {
      setProposal(result.preview);
      setStatus('preview');
    } else {
      setError(result.error);
      setStatus('error');
    }
  };

  const apply = () => {
    if (!proposal) return;
    onApply({ persona: proposal.persona, profile: proposal.profile });
    close();
  };

  const title = mode === 'improve' ? 'Improve with AI' : 'Format with AI';

  const personaRows = SHEET_AI_PERSONA_FIELDS.map(({ key, label }) => {
    const before = textOf(persona[key]);
    const after = textOf(proposal?.persona[key]);
    return { key, label, before, after, changed: before !== after };
  });
  const profileRows = SHEET_AI_PROFILE_FIELDS.map(({ key, label }) => {
    const before = textOf(profile?.[key]);
    const after = textOf(proposal?.profile?.[key]);
    return { key, label, before, after, changed: before !== after };
  }).filter((row) => row.after.trim().length > 0 || row.changed);
  const changedCount = [...personaRows, ...profileRows].filter((row) => row.changed).length;

  return (
    <>
      <Card>
        <SectionTitle>Sheet helpers</SectionTitle>
        <Hint>
          Each helper remembers its own model. Format fixes the format and the latest persona rules. Improve makes the voice and
          details richer. Nothing changes until you confirm.
        </Hint>
        <View style={styles.actions}>
          <Button
            label={busy && mode === 'format' ? 'Formatting…' : 'Format with AI'}
            onPress={() => setMode('format')}
            disabled={busy}
            style={styles.flex}
            wrapLabel
          />
          <Button
            label={busy && mode === 'improve' ? 'Improving…' : 'Improve with AI'}
            onPress={() => setMode('improve')}
            disabled={busy}
            style={styles.flex}
            wrapLabel
          />
        </View>
      </Card>

      <Sheet visible={mode !== null} title={title} onClose={close}>
        {status === 'idle' && mode ? (
          <HelperPicker action={mode} onRun={choice => void start(mode, choice)} />
        ) : null}
        {status === 'loading' ? (
          <View style={styles.loadingBlock}>
            {reduce ? null : (
              <ActivityIndicator color={colors.accent} accessibilityLabel="Working on your sheet" />
            )}
            <Text style={styles.body} accessibilityLiveRegion="polite">
              {mode === 'format'
                ? 'Formatting your sheet to the latest persona rules…'
                : 'Improving your sheet from its current details…'}
            </Text>
            <Hint>This uses one model call. You can cancel now and nothing will change.</Hint>
            <Button label="Cancel" onPress={close} />
          </View>
        ) : null}

        {status === 'error' && error ? (
          <View style={styles.block}>
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
            <Hint>The sheet is unchanged. Check your provider key or try another model.</Hint>
            <View style={styles.actions}>
              <Button
                label="Try again"
                variant="primary"
                onPress={() => setStatus('idle')}
                style={styles.flex}
              />
              <Button label="Close" onPress={close} style={styles.flex} />
            </View>
          </View>
        ) : null}

        {status === 'preview' && proposal ? (
          <View style={styles.block}>
            <Text style={styles.body} accessibilityLiveRegion="polite">
              {proposal.message}
            </Text>
            {!proposal.usedModel ? (
              <Hint>No model was called. The offline provider updated the sheet from its own details.</Hint>
            ) : null}
            {proposal.notes.length > 0 ? (
              <View style={styles.notes}>
                {proposal.notes.map((note, index) => (
                  <Text key={index} style={styles.note}>
                    • {note}
                  </Text>
                ))}
              </View>
            ) : null}
            <Hint>
              {changedCount === 0
                ? 'No fields changed.'
                : `${changedCount} ${changedCount === 1 ? 'field is' : 'fields are'} new or changed. They are marked below.`}
            </Hint>

            <View style={styles.preview}>
              <Text style={styles.groupLabel}>Persona fields</Text>
              {personaRows.map((row) => (
                <View key={row.key} style={styles.fieldRow}>
                  <Text style={styles.fieldLabel}>{row.label}</Text>
                  {row.changed ? (
                    <>
                      <Text style={styles.wasLabel}>Now: {showValue(row.before)}</Text>
                      <Text style={styles.newValue}>{showValue(row.after)}</Text>
                    </>
                  ) : (
                    <Text style={styles.sameValue}>{showValue(row.after)}</Text>
                  )}
                </View>
              ))}

              {profileRows.length > 0 ? (
                <>
                  <Text style={styles.groupLabel}>Profile fields</Text>
                  {profileRows.map((row) => (
                    <View key={row.key} style={styles.fieldRow}>
                      <Text style={styles.fieldLabel}>{row.label}</Text>
                      {row.changed ? (
                        <>
                          <Text style={styles.wasLabel}>Now: {showValue(row.before)}</Text>
                          <Text style={styles.newValue}>{showValue(row.after)}</Text>
                        </>
                      ) : (
                        <Text style={styles.sameValue}>{showValue(row.after)}</Text>
                      )}
                    </View>
                  ))}
                </>
              ) : null}
            </View>

            <View style={styles.actions}>
              <Button
                label="Use this sheet"
                variant="primary"
                onPress={apply}
                style={styles.flex}
                wrapLabel
              />
              <Button label="Cancel" onPress={close} style={styles.flex} />
            </View>
          </View>
        ) : null}
      </Sheet>
    </>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    actions: { flexDirection: 'row', gap: S.sm, alignItems: 'stretch' },
    flex: { flex: 1 },
    block: { gap: S.md },
    loadingBlock: { gap: S.md, alignItems: 'flex-start' },
    body: { ...TYPE.body, color: colors.text },
    error: { ...TYPE.bodyStrong, color: colors.danger },
    notes: { gap: 2 },
    note: { ...TYPE.caption, color: colors.textMuted, lineHeight: 17 },
    preview: {
      gap: S.sm,
      padding: S.md,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surfaceRaised,
    },
    groupLabel: {
      ...TYPE.caption,
      color: colors.textMuted,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.8,
      marginTop: S.xs,
    },
    fieldRow: { gap: 2 },
    fieldLabel: { ...TYPE.label, color: colors.textMuted },
    wasLabel: { ...TYPE.caption, color: colors.textFaint, lineHeight: 16 },
    newValue: { ...TYPE.bodyStrong, color: colors.accent },
    sameValue: { ...TYPE.body, color: colors.text },
  });
