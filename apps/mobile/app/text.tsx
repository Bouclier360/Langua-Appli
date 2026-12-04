import { useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Banner, Button, colors, styles } from '../src/components/ui';
import { api, friendlyError } from '../src/lib/api';
import { useMe } from '../src/lib/me-context';
import { useI18n } from '../src/i18n';

interface Msg {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Text fallback (SPEC §97): same companion, used when voice is unavailable or the learner
 * prefers typing. The conversation stays on the device; only the last 20 turns are sent.
 */
export default function TextPractice() {
  const { me } = useMe();
  const { t } = useI18n();
  const profile = me?.profiles[0];
  const [messages, setMessages] = useState<Msg[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sessionIdRef = useRef<string | undefined>(undefined);
  const counter = useRef(0);

  const send = async () => {
    const message = draft.trim();
    if (!message || !profile || busy) return;
    const history = messages.slice(-20).map(({ role, content }) => ({ role, content }));
    const mine: Msg = { id: `m${++counter.current}`, role: 'user', content: message };
    setMessages((m) => [...m, mine]);
    setDraft('');
    setBusy(true);
    setError(null);
    try {
      const res = await api.sendText({
        profileId: profile.id,
        sessionId: sessionIdRef.current,
        message,
        history,
      });
      sessionIdRef.current = res.sessionId;
      setMessages((m) => [
        ...m,
        { id: `m${++counter.current}`, role: 'assistant', content: res.reply },
      ]);
    } catch (err) {
      setError(friendlyError(err, t));
      setMessages((m) => m.filter((x) => x.id !== mine.id));
      setDraft(message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        {error ? (
          <View style={{ padding: 12 }}>
            <Banner tone="error">{error}</Banner>
          </View>
        ) : null}
        <FlatList
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, gap: 10 }}
          ListEmptyComponent={
            <Text style={[styles.body, { color: colors.muted }]}>{t('text.empty')}</Text>
          }
          renderItem={({ item }) => (
            <View
              style={{
                alignSelf: item.role === 'user' ? 'flex-end' : 'flex-start',
                maxWidth: '85%',
                backgroundColor: item.role === 'user' ? colors.primary : colors.card,
                borderRadius: 14,
                padding: 12,
                borderWidth: item.role === 'user' ? 0 : 1,
                borderColor: colors.border,
              }}
            >
              <Text
                style={{
                  color: item.role === 'user' ? colors.primaryText : colors.text,
                  fontSize: 16,
                }}
              >
                {item.content}
              </Text>
            </View>
          )}
        />
        <View style={{ flexDirection: 'row', gap: 8, padding: 12, alignItems: 'center' }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={t('text.placeholder')}
            accessibilityLabel={t('text.placeholder')}
            placeholderTextColor={colors.muted}
            style={[styles.input, { flex: 1 }]}
            maxLength={4000}
            multiline
          />
          <View style={{ width: 90 }}>
            <Button
              label={t('text.send')}
              onPress={() => void send()}
              loading={busy}
              disabled={!draft.trim()}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
