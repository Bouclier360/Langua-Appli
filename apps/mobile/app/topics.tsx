import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MAX_COMPANION_TOPICS, type CompanionTopic } from '@lingualife/shared';
import { Banner, Body, Button, Field, Screen, Title, colors, styles } from '../src/components/ui';
import { api, friendlyError } from '../src/lib/api';
import { useMe } from '../src/lib/me-context';

/**
 * "Mes sujets": the learner lists subjects the companion should talk about.
 * Each topic is checked on the server; violent, sexual, hateful or otherwise unsafe
 * subjects are refused and never saved.
 */
export default function Topics() {
  const { me } = useMe();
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
      setError(friendlyError(err));
    }
  }, [profile]);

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
      setTopics((t) => [topic, ...t]);
      setTitle('');
      setNotes('');
      setInfo('Topic saved. Your companion will use it in your next conversation.');
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    setError(null);
    try {
      await api.deleteTopic(profile.id, id);
      setTopics((t) => t.filter((x) => x.id !== id));
    } catch (err) {
      setError(friendlyError(err));
    }
  };

  return (
    <Screen>
      <Title>My topics</Title>
      <Body muted>
        Add the subjects you want to practise: your job, a trip, a hobby, an interview… Your
        companion will bring them up. Violent, sexual, hateful or other unsafe subjects are not
        accepted.
      </Body>
      {error ? <Banner tone="error">{error}</Banner> : null}
      {info ? <Banner>{info}</Banner> : null}

      <Field
        label="Topic"
        value={title}
        onChangeText={setTitle}
        maxLength={80}
        placeholder="e.g. Talking to customers at work"
      />
      <Field
        label="Details (optional): words or situations to practise"
        value={notes}
        onChangeText={setNotes}
        maxLength={1000}
        multiline
        placeholder="e.g. greeting customers, explaining prices, saying sorry"
      />
      <Button
        label="Add topic"
        onPress={() => void add()}
        loading={busy}
        disabled={title.trim().length < 2 || topics.length >= MAX_COMPANION_TOPICS}
      />

      {topics.map((t) => (
        <View key={t.id} style={[styles.card, { flexDirection: 'row', alignItems: 'center' }]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text }}>{t.title}</Text>
            {t.notes ? <Body muted>{t.notes}</Body> : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Delete topic ${t.title}`}
            onPress={() => void remove(t.id)}
            style={{ padding: 8 }}
          >
            <Text style={{ color: colors.danger, fontWeight: '600' }}>Delete</Text>
          </Pressable>
        </View>
      ))}
      {topics.length === 0 ? <Body muted>No topics yet.</Body> : null}
    </Screen>
  );
}
