import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MAX_COMPANION_TOPICS, type CompanionTopic } from '@lingualife/shared';
import { Banner, Body, Button, Field, Screen, Title, colors, styles } from '../src/components/ui';
import { api, friendlyError } from '../src/lib/api';
import { useMe } from '../src/lib/me-context';
import { useI18n } from '../src/i18n';

/**
 * "Mes sujets": the learner lists subjects the companion should talk about.
 * Each topic is checked on the server; violent, sexual, hateful or otherwise unsafe
 * subjects are refused and never saved.
 */
export default function Topics() {
  const { me } = useMe();
  const { t } = useI18n();
  const profile = me?.profiles[0];
  const [topics, setTopics] = useState<CompanionTopic[]>([]);
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile) return;
    try {
      setTopics((await api.listTopics(profile.id)).topics);
    } catch (err) {
      setError(friendlyError(err, t));
    }
  }, [profile, t]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!profile) return null;

  const add = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const topic = await api.addTopic(profile.id, { title: title.trim(), notes: notes.trim() });
      setTopics((list) => [topic, ...list]);
      setTitle('');
      setNotes('');
      setInfo(t('topics.saved'));
    } catch (err) {
      setError(friendlyError(err, t));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setError(null);
    try {
      await api.deleteTopic(profile.id, id);
      setTopics((list) => list.filter((x) => x.id !== id));
    } catch (err) {
      setError(friendlyError(err, t));
    }
  };

  return (
    <Screen>
      <Title>{t('topics.title')}</Title>
      <Body muted>{t('topics.intro')}</Body>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {info ? <Banner>{info}</Banner> : null}

      <Field
        label={t('topics.topic')}
        value={title}
        onChangeText={setTitle}
        maxLength={80}
        placeholder={t('topics.topicPlaceholder')}
      />
      <Field
        label={t('topics.details')}
        value={notes}
        onChangeText={setNotes}
        maxLength={1000}
        multiline
        placeholder={t('topics.detailsPlaceholder')}
      />
      <Button
        label={t('topics.add')}
        onPress={() => void add()}
        loading={busy}
        disabled={title.trim().length < 2 || topics.length >= MAX_COMPANION_TOPICS}
      />

      {topics.map((topic) => (
        <View key={topic.id} style={[styles.card, { flexDirection: 'row', alignItems: 'center' }]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text }}>
              {topic.title}
            </Text>
            {topic.notes ? <Body muted>{topic.notes}</Body> : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('topics.deleteLabel', { title: topic.title })}
            onPress={() => void remove(topic.id)}
            style={{ padding: 8 }}
          >
            <Text style={{ color: colors.danger, fontWeight: '600' }}>{t('common.delete')}</Text>
          </Pressable>
        </View>
      ))}
      {topics.length === 0 ? <Body muted>{t('topics.none')}</Body> : null}
    </Screen>
  );
}
