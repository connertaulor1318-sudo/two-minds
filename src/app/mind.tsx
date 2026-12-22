import { useCallback, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { HUMAN_ID } from '../types/bot';
import { makeHumanBot } from '../logic/human';
import { getPlayer } from '../state/player';
import { archiveMind, burnMind } from '../state/archived';
import { BurnDialog } from '../components/BurnDialog';
import { DIFFICULTY_LABELS } from '../logic/difficulty';

import { getMind, setSlot, updateMind } from '../state/minds';
import { providerLabel } from '../providers';
import { historyForMind, rivalriesFor } from '../state/history';
import { generateProfile } from '../logic/profileAI';
import { formatShortDate } from '../logic/format';
import { useColors, useStyles } from '../state/theme';
import { R, S, TYPE, type Palette } from '../design/tokens';
import { Monogram } from '../ui/Avatar';
import { Banner } from '../ui/Banner';
import { Button } from '../ui/Button';
import { Card, Hint, SectionTitle } from '../ui/Card';
import { Chip } from '../ui/Controls';
import { Icon } from '../ui/Icons';
import { desktopContentWidth, desktopFormStyle, useDesktopLayout } from '../design/layout';
import { ScrollArea } from '../ui/Scrollbar';

function profileFor(id: string) {
  return id === HUMAN_ID ? makeHumanBot('w') : getMind(id);
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const styles = useStyles(makeStyles);
  if (value.trim().length === 0) return null;
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

export default function MindProfileScreen() {
  const styles = useStyles(makeStyles);
  const colors = useColors();
  const router = useRouter();
  const wide = useDesktopLayout();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const player = id === HUMAN_ID;
  const [confirmBurn, setConfirmBurn] = useState(false);
  const [mind, setMind] = useState(() => profileFor(id));
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    setMind(profileFor(id));
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  if (!mind) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <View style={styles.missing}>
          <Text style={styles.missingTitle}>This mind is not here</Text>
          <Text style={styles.missingText}>It may have been deleted.</Text>
          <Button label="Back to Minds" onPress={() => router.replace('/minds')} />
        </View>
      </SafeAreaView>
    );
  }

  const profile = mind.profile;
  const rivals = rivalriesFor(id, Infinity);
  const record = player ? rivals.reduce((total, rival) => ({
    games: total.games + rival.games, wins: total.wins + rival.wins,
    losses: total.losses + rival.losses, draws: total.draws + rival.draws,
  }), mind.record) : mind.record;
  const rivalries = rivals.slice(0, 5);
  const accent = profile.accent || colors.accent;
  const recent = historyForMind(mind.id).slice(0, 8);
  const bannerWidth = Math.max(240, Math.min(desktopContentWidth(width, wide), 900) - S.lg * 2 - 2);

  const regenerate = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await generateProfile(mind);
      updateMind(mind.id, { profile: result.profile });
      setNote(result.note);
    } finally {
      setBusy(false);
      refresh();
    }
  };

  const play = () => {
    setSlot('w', mind.id);
    router.push('/game');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={styles.iconButton}
        >
          <Icon name="back" size={22} color={colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>{player ? 'Player' : 'Mind'} profile</Text>
        <Pressable
          onPress={() => router.push(`/profile-edit?id=${mind.id}`)}
          accessibilityRole="button"
          accessibilityLabel={`Edit the profile of ${mind.persona.name}`}
          hitSlop={8}
          style={styles.iconButton}
        >
          <Icon name="edit" size={20} color={colors.text} />
        </Pressable>
      </View>

      <ScrollArea contentContainerStyle={[styles.content, wide && desktopFormStyle]}>
        <View style={[styles.hero, { borderColor: accent }]}>
          {profile.bannerPhoto ? <Image source={{ uri: profile.bannerPhoto }} style={{ width: '100%', height: 128 }} /> :
            <Banner style={profile.banner} width={bannerWidth} height={128} />}
          <View style={styles.heroBody}>
            <View style={[styles.avatarRing, { borderColor: accent }]}>
              <Monogram avatar={mind.avatar} name={mind.persona.name} size={72} />
            </View>
            <View style={styles.heroInfo}>
              <Text style={styles.name} numberOfLines={1}>
                {mind.persona.name}
              </Text>
              <Text style={styles.title} numberOfLines={1}>
                @{profile.handle || (player ? 'player' : mind.persona.name.toLowerCase().replace(/\s+/g, '_'))}
              </Text>
              <Text style={styles.tagline} numberOfLines={2}>
                {profile.title || mind.persona.tagline || profile.motto}
              </Text>
            </View>
          </View>
          <View style={styles.statsRow}>
            {!player && <View style={styles.eloBadge}>
              <Text style={styles.eloLabel}>ELO</Text>
              <Text style={styles.eloValue}>{mind.elo ?? 1200}</Text>
            </View>}
            <Text style={styles.recordText}>
              {record.wins}W · {record.draws}D · {record.losses}L
            </Text>
            <Text style={styles.recordText}>{record.games} {record.games === 1 ? 'game' : 'games'}</Text>
          </View>
        </View>

        {profile.motto ? <Text style={styles.motto}>“{profile.motto}”</Text> : null}

        {!player && <View style={styles.actionRow}>
          <Chip label="White" small onPress={() => { setSlot('w', mind.id); setNote(`${mind.persona.name} now plays White.`); }} />
          <Chip label="Black" small onPress={() => { setSlot('b', mind.id); setNote(`${mind.persona.name} now plays Black.`); }} />
          <Chip label="Play" small active onPress={play} />
          <Chip label="Edit profile" small onPress={() => router.push(`/profile-edit?id=${mind.id}`)} />
          <Chip label={busy ? 'Writing…' : 'Regenerate with AI'} small onPress={() => void regenerate()} />
        </View>}
        {note ? <Text style={styles.note}>{note}</Text> : null}

        <Card>
          <SectionTitle>About me</SectionTitle>
          <Text style={styles.bio}>{profile.bio || 'Edit your profile to add a bio.'}</Text>
          <InfoRow label="Gender" value={profile.gender || 'Not specified'} />
          {player && <>
            <InfoRow label="Member since" value={formatShortDate(getPlayer().joined)} />
            <InfoRow label="Likes" value={profile.likes} />
            <InfoRow label="Dislikes" value={profile.dislikes} />
            <Hint>Record based on saved game history.</Hint>
          </>}
        </Card>

        {!player && <>
        <Card>
          <SectionTitle>Personality</SectionTitle>
          <InfoRow label="Difficulty" value={DIFFICULTY_LABELS[mind.difficulty.preset]} />
          <InfoRow
            label="Default model"
            value={`${providerLabel(mind.provider)} · ${mind.modelName || mind.model || 'Not set'}`}
          />
          <Button label="Edit character and model" onPress={() => router.push(`/editor?id=${id}`)} />
          <InfoRow label="Temperament" value={mind.persona.temperament} />
          <InfoRow label="Voice" value={mind.persona.voice} />
          <InfoRow label="Speech style" value={mind.persona.speechStyle} />
          <InfoRow label="Humour" value={mind.persona.humour} />
          <InfoRow label="Fears" value={mind.persona.fears} />
          <InfoRow label="Chess style" value={mind.persona.chessStyle} />
          <InfoRow label="Risk" value={`${mind.persona.risk} of 5`} />
          <InfoRow label="Likes" value={profile.likes} />
          <InfoRow label="Dislikes" value={profile.dislikes} />
          {mind.persona.catchphrases.length > 0 ? (
            <InfoRow label="Catchphrases" value={mind.persona.catchphrases.join(' · ')} />
          ) : null}
          {mind.persona.never.length > 0 ? (
            <InfoRow label="Never" value={mind.persona.never.join(' · ')} />
          ) : null}
        </Card>

        <Card>
          <SectionTitle>Record</SectionTitle>
          <View style={styles.recordGrid}>
            <View style={styles.recordCell}>
              <Text style={styles.recordValue}>{record.wins}</Text>
              <Text style={styles.recordLabel}>Wins</Text>
            </View>
            <View style={styles.recordCell}>
              <Text style={styles.recordValue}>{record.draws}</Text>
              <Text style={styles.recordLabel}>Draws</Text>
            </View>
            <View style={styles.recordCell}>
              <Text style={styles.recordValue}>{record.losses}</Text>
              <Text style={styles.recordLabel}>Losses</Text>
            </View>
            <View style={styles.recordCell}>
              <Text style={styles.recordValue}>{mind.elo ?? 1200}</Text>
              <Text style={styles.recordLabel}>Elo</Text>
            </View>
          </View>
          <Hint>Elo starts at 1200. It changes after every finished game against another mind.</Hint>
        </Card>

        </>}
        <Card>
          <SectionTitle>Rivalries</SectionTitle>
          {rivalries.length === 0 ? (
            <Text style={styles.bio}>No rivalries yet. Play a game to start one.</Text>
          ) : (
            rivalries.map((rival) => (
              <View key={rival.opponentId} style={styles.listRow}>
                <View style={styles.listBody}>
                  <Text style={styles.listTitle} numberOfLines={1}>
                    {rival.opponentName}
                  </Text>
                  <Text style={styles.listMeta}>
                    {rival.games} {rival.games === 1 ? 'game' : 'games'} · {rival.wins}W {rival.draws}D {rival.losses}L
                  </Text>
                </View>
                <Text
                  style={[
                    styles.badgeText,
                    { color: rival.lastResult === 'win' ? colors.success : rival.lastResult === 'loss' ? colors.danger : colors.warning },
                  ]}
                >
                  Last: {rival.lastResult}
                </Text>
              </View>
            ))
          )}
        </Card>

        <Card>
          <SectionTitle>Recent games</SectionTitle>
          {recent.length === 0 ? (
            <Text style={styles.bio}>No finished games yet.</Text>
          ) : (
            recent.map((game) => {
              const isWhite = game.whiteId === mind.id;
              const opponent = isWhite ? game.blackName : game.whiteName;
              const before = isWhite ? game.whiteEloBefore : game.blackEloBefore;
              const after = isWhite ? game.whiteEloAfter : game.blackEloAfter;
              const delta = after - before;
              const outcome = game.winner === null ? 'draw' : (game.winner === 'w') === isWhite ? 'win' : 'loss';
              return (
                <View key={game.id} style={styles.listRow}>
                  <View style={styles.listBody}>
                    <Text style={styles.listTitle} numberOfLines={1}>
                      vs {opponent}
                    </Text>
                    <Text style={styles.listMeta} numberOfLines={2}>
                      {formatShortDate(game.at)} · {outcome}
                      {game.tournamentName ? ` · ${game.tournamentName}` : ''} · Elo {before} → {after} ({delta >= 0 ? '+' : ''}{delta})
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.badgeText,
                      { color: outcome === 'win' ? colors.success : outcome === 'loss' ? colors.danger : colors.warning },
                    ]}
                  >
                    {outcome.toUpperCase()}
                  </Text>
                </View>
              );
            })
          )}
        </Card>

        {!player && <Card>
          <SectionTitle>Notes</SectionTitle>
          {profile.moodNote ? (
            <Text style={styles.mood}>Mood right now: {profile.moodNote}</Text>
          ) : null}
          <Text style={styles.bio}>{profile.notes || 'No notes yet. After a game the mind can write here.'}</Text>
          {profile.updatedBy !== '' ? (
            <Hint>
              Last updated by {profile.updatedBy === 'ai' ? 'the mind' : 'you'}
              {profile.updatedAt ? ` on ${formatShortDate(profile.updatedAt)}` : ''}.
            </Hint>
          ) : null}
        </Card>}

        <Button
          label="Edit profile"
          icon="edit"
          variant="primary"
          onPress={() => router.push(`/profile-edit?id=${mind.id}`)}
        />
        {!player && <View style={styles.actionRow}>
          <Chip label="Archive" onPress={() => { archiveMind(id); router.back(); }} />
          <Chip label="Burn" onPress={() => setConfirmBurn(true)} />
        </View>}
      </ScrollArea>
      <BurnDialog mind={confirmBurn ? mind : null} onCancel={() => setConfirmBurn(false)} onConfirm={() => { burnMind(id); router.back(); }} />
    </SafeAreaView>
  );
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.bg },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.md,
      paddingHorizontal: S.lg,
      paddingVertical: S.sm,
    },
    iconButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.line,
    },
    topTitle: { ...TYPE.headline, color: colors.text, flex: 1 },
    content: { padding: S.lg, gap: S.md, paddingBottom: S.giant },
    hero: {
      borderRadius: R.lg,
      borderWidth: 1,
      borderColor: colors.line,
      backgroundColor: colors.surface,
      overflow: 'hidden',
    },
    heroBody: { alignItems: 'flex-start', gap: S.sm, paddingHorizontal: S.md, marginTop: -28 },
    avatarRing: {
      borderRadius: 40,
      borderWidth: 3,
      borderColor: colors.surface,
      backgroundColor: colors.surface,
    },
    heroInfo: { width: '100%', paddingBottom: S.sm, gap: 2 },
    name: { ...TYPE.headline, color: colors.text, fontSize: 20 },
    title: { ...TYPE.label, color: colors.accent },
    tagline: { ...TYPE.caption, color: colors.textMuted, lineHeight: 16 },
    statsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      paddingHorizontal: S.md,
      paddingVertical: S.sm,
      flexWrap: 'wrap',
    },
    eloBadge: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: 4,
      paddingHorizontal: S.sm,
      paddingVertical: 4,
      borderRadius: R.pill,
      backgroundColor: colors.accentSoft,
    },
    eloLabel: { ...TYPE.caption, color: colors.accent, fontWeight: '800', fontSize: 9 },
    eloValue: { ...TYPE.label, color: colors.accent, fontWeight: '800' },
    recordText: { ...TYPE.caption, color: colors.textMuted, fontWeight: '600' },
    motto: { ...TYPE.body, color: colors.textMuted, fontStyle: 'italic', textAlign: 'center' },
    actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    note: { ...TYPE.caption, color: colors.success },
    bio: { ...TYPE.body, color: colors.text, fontSize: 14 },
    mood: { ...TYPE.label, color: colors.accent },
    infoRow: { gap: 1 },
    infoLabel: { ...TYPE.caption, color: colors.textFaint, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 10 },
    infoValue: { ...TYPE.body, color: colors.text, fontSize: 14 },
    recordGrid: { flexDirection: 'row', gap: S.sm },
    recordCell: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: S.sm,
      borderRadius: R.md,
      backgroundColor: colors.surfaceRaised,
      gap: 2,
    },
    recordValue: { ...TYPE.headline, color: colors.text },
    recordLabel: { ...TYPE.caption, color: colors.textMuted, fontSize: 10 },
    listRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: S.sm,
      paddingVertical: S.sm,
      borderBottomWidth: 1,
      borderBottomColor: colors.line,
    },
    listBody: { flex: 1, gap: 2 },
    listTitle: { ...TYPE.label, color: colors.text },
    listMeta: { ...TYPE.caption, color: colors.textMuted },
    badgeText: { ...TYPE.caption, fontWeight: '800', fontSize: 10 },
    missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.md, padding: S.xxl },
    missingTitle: { ...TYPE.title, color: colors.text },
    missingText: { ...TYPE.body, color: colors.textMuted },
  });
