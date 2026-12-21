import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Input } from '@/components/Input';
import { useAiReview } from '@/lib/ai-review';
import { extractTasks } from '@/lib/api';
import { dateToString, deviceTimezone } from '@/lib/date';
import { theme } from '@/lib/theme';

export default function AiInputScreen() {
  const router = useRouter();
  const { beginReview } = useAiReview();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emptyResult, setEmptyResult] = useState(false);

  async function extract() {
    if (busy || !text.trim()) return;
    Keyboard.dismiss();
    setBusy(true);
    setError(null);
    setEmptyResult(false);
    try {
      const tasks = await extractTasks(text.trim(), dateToString(new Date()), deviceTimezone());
      if (tasks.length === 0) {
        setEmptyResult(true);
        return;
      }
      beginReview(tasks);
      router.push('/ai-review');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not extract tasks. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={96} style={styles.flex}>
        <TouchableWithoutFeedback accessible={false} onPress={Keyboard.dismiss}>
          <View style={styles.flex}>
            <ScrollView
              contentContainerStyle={styles.container}
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              keyboardShouldPersistTaps="handled"
              style={styles.flex}
            >
              <View style={styles.heading}>
                <Text style={styles.title}>Describe what you need to do</Text>
                <Text style={styles.subtitle}>Write naturally. You will review every task before anything is saved.</Text>
              </View>
              <ErrorBanner message={error} />
              {emptyResult && <Text style={styles.emptyResult}>No tasks found. Try adding more actionable details.</Text>}
              <Input
                autoFocus
                editable={!busy}
                label="Task notes"
                maxLength={3000}
                multiline
                onChangeText={(value) => {
                  setText(value);
                  setEmptyResult(false);
                }}
                placeholder="Tomorrow, review the marketing report and schedule a meeting with Peter..."
                style={styles.input}
                value={text}
              />
              <Text style={styles.counter}>{text.length} / 3000</Text>
            </ScrollView>
            <View style={styles.footer}>
              <Button
                disabled={!text.trim()}
                label="Extract"
                loading={busy}
                onPress={() => void extract()}
              />
              {error && (
                <Button
                  disabled={!text.trim() || busy}
                  label="Retry"
                  onPress={() => void extract()}
                  variant="secondary"
                />
              )}
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: theme.colors.background, flex: 1 },
  flex: { flex: 1 },
  container: { gap: theme.spacing.md, padding: theme.spacing.md, paddingBottom: theme.spacing.xl },
  heading: { gap: theme.spacing.sm, marginBottom: theme.spacing.sm },
  title: { color: theme.colors.text, fontSize: theme.typography.heading, fontWeight: '700' },
  subtitle: { color: theme.colors.muted, fontSize: theme.typography.body, lineHeight: 24 },
  input: { minHeight: 220 },
  counter: { alignSelf: 'flex-end', color: theme.colors.muted, fontSize: theme.typography.small },
  emptyResult: { color: theme.colors.muted, fontSize: theme.typography.body, textAlign: 'center' },
  footer: { backgroundColor: theme.colors.background, borderTopColor: theme.colors.border, borderTopWidth: 1, gap: theme.spacing.sm, padding: theme.spacing.md },
});
