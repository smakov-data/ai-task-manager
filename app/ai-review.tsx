import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorBanner } from '@/components/ErrorBanner';
import { Input } from '@/components/Input';
import { useAiReview } from '@/lib/ai-review';
import { dateFromString, dateToString } from '@/lib/date';
import { createExtractedTasks } from '@/lib/tasks';
import { theme } from '@/lib/theme';
import type { ReviewTask, TaskPriority } from '@/lib/types';

const priorities: TaskPriority[] = ['low', 'medium', 'high'];

export default function AiReviewScreen() {
  const router = useRouter();
  const { tasks, setTasks, clearReview } = useAiReview();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerTaskId, setPickerTaskId] = useState<string | null>(null);

  function updateTask(clientId: string, changes: Partial<ReviewTask>) {
    setTasks(tasks.map((task) => (task.clientId === clientId ? { ...task, ...changes } : task)));
  }

  function removeTask(clientId: string) {
    setTasks(tasks.filter((task) => task.clientId !== clientId));
    if (pickerTaskId === clientId) setPickerTaskId(null);
  }

  function selectDate(clientId: string, event: DateTimePickerEvent, value?: Date) {
    if (Platform.OS === 'android') setPickerTaskId(null);
    if (event.type === 'set' && value) updateTask(clientId, { deadline: dateToString(value) });
  }

  async function save() {
    if (saving || tasks.length === 0) return;
    if (tasks.some((task) => !task.title.trim())) {
      setError('Every task needs a title.');
      return;
    }

    setSaving(true);
    setError(null);
    const count = tasks.length;
    try {
      await createExtractedTasks(
        tasks.map(({ clientId: _clientId, ...task }) => ({ ...task, title: task.title.trim() })),
      );
      clearReview();
      router.dismissTo({ pathname: '/', params: { saved: String(count) } });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save tasks. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={96} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.heading}>
            <Text style={styles.title}>Review before saving</Text>
            <Text style={styles.subtitle}>Edit or remove tasks. Nothing has been written to your task list yet.</Text>
          </View>
          <ErrorBanner message={error} />

          {tasks.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No tasks selected</Text>
              <Text style={styles.subtitle}>Go back to extract tasks again.</Text>
            </View>
          ) : (
            tasks.map((task, index) => (
              <View key={task.clientId} style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>Task {index + 1}</Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={saving}
                    hitSlop={8}
                    onPress={() => removeTask(task.clientId)}
                    style={styles.removeButton}
                  >
                    <Text style={styles.removeText}>Remove</Text>
                  </Pressable>
                </View>
                <Input
                  editable={!saving}
                  label="Title"
                  maxLength={200}
                  onChangeText={(title) => updateTask(task.clientId, { title })}
                  value={task.title}
                />
                <Input
                  editable={!saving}
                  label="Description"
                  maxLength={2000}
                  multiline
                  onChangeText={(description) => updateTask(task.clientId, { description })}
                  value={task.description}
                />
                <View style={styles.field}>
                  <Text style={styles.label}>Priority</Text>
                  <View style={styles.segmented}>
                    {priorities.map((priority) => {
                      const selected = priority === task.priority;
                      return (
                        <Pressable
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected, disabled: saving }}
                          disabled={saving}
                          key={priority}
                          onPress={() => updateTask(task.clientId, { priority })}
                          style={[styles.segment, selected && styles.selectedSegment]}
                        >
                          <Text style={[styles.segmentText, selected && styles.selectedSegmentText]}>
                            {priority[0].toUpperCase() + priority.slice(1)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>Deadline</Text>
                  <View style={styles.deadlineRow}>
                    <Button
                      disabled={saving}
                      label={task.deadline ?? 'Choose date'}
                      onPress={() => {
                        Keyboard.dismiss();
                        setPickerTaskId(task.clientId);
                      }}
                      style={styles.dateButton}
                      variant="secondary"
                    />
                    {task.deadline && (
                      <Button
                        disabled={saving}
                        label="Clear"
                        onPress={() => updateTask(task.clientId, { deadline: null })}
                        variant="secondary"
                      />
                    )}
                  </View>
                  {pickerTaskId === task.clientId && (
                    <DateTimePicker
                      display={Platform.OS === 'ios' ? 'inline' : 'default'}
                      mode="date"
                      onChange={(event, value) => selectDate(task.clientId, event, value)}
                      value={task.deadline ? dateFromString(task.deadline) : new Date()}
                    />
                  )}
                  {Platform.OS === 'ios' && pickerTaskId === task.clientId && (
                    <Button label="Done" onPress={() => setPickerTaskId(null)} variant="secondary" />
                  )}
                </View>
              </View>
            ))
          )}

          <Button
            disabled={tasks.length === 0}
            label={`Save ${tasks.length} ${tasks.length === 1 ? 'task' : 'tasks'}`}
            loading={saving}
            onPress={() => void save()}
          />
          {error && (
            <Button
              disabled={tasks.length === 0 || saving}
              label="Retry"
              onPress={() => void save()}
              variant="secondary"
            />
          )}
        </ScrollView>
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
  card: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.radius.lg, borderWidth: 1, gap: theme.spacing.md, padding: theme.spacing.md },
  cardHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  cardTitle: { color: theme.colors.text, fontSize: theme.typography.body, fontWeight: '700' },
  removeButton: { justifyContent: 'center', minHeight: 44, paddingHorizontal: theme.spacing.sm },
  removeText: { color: theme.colors.danger, fontSize: theme.typography.small, fontWeight: '600' },
  field: { gap: theme.spacing.sm },
  label: { color: theme.colors.text, fontSize: theme.typography.small, fontWeight: '600' },
  segmented: { borderColor: theme.colors.border, borderRadius: theme.radius.md, borderWidth: 1, flexDirection: 'row', overflow: 'hidden' },
  segment: { alignItems: 'center', flex: 1, justifyContent: 'center', minHeight: 48, paddingHorizontal: theme.spacing.sm },
  selectedSegment: { backgroundColor: theme.colors.primary },
  segmentText: { color: theme.colors.text, fontSize: theme.typography.small, fontWeight: '600' },
  selectedSegmentText: { color: theme.colors.surface },
  deadlineRow: { flexDirection: 'row', gap: theme.spacing.sm },
  dateButton: { flex: 1 },
  empty: { alignItems: 'center', gap: theme.spacing.sm, padding: theme.spacing.xl },
  emptyTitle: { color: theme.colors.text, fontSize: theme.typography.heading, fontWeight: '700' },
});
