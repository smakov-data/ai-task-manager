import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { createTask, deleteTask, getTask, updateTask } from '@/lib/tasks';
import { dateFromString, dateToString } from '@/lib/date';
import { theme } from '@/lib/theme';
import type { TaskInput, TaskPriority, TaskStatus } from '@/lib/types';

const priorities: TaskPriority[] = ['low', 'medium', 'high'];

export default function TaskEditorScreen() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const editing = Boolean(id);
  const router = useRouter();
  const navigation = useNavigation();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [status, setStatus] = useState<TaskStatus>('pending');
  const [deadline, setDeadline] = useState<string | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: editing ? 'Edit task' : 'New task' });
  }, [editing, navigation]);

  useEffect(() => {
    if (!id) return;
    let active = true;
    void getTask(id)
      .then((task) => {
        if (!active) return;
        setTitle(task.title);
        setDescription(task.description);
        setPriority(task.priority);
        setStatus(task.status);
        setDeadline(task.deadline);
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : 'Could not load the task.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [id]);

  function selectDate(event: DateTimePickerEvent, value?: Date) {
    if (Platform.OS === 'android') setShowDatePicker(false);
    if (event.type === 'set' && value) setDeadline(dateToString(value));
  }

  async function save() {
    if (saving || deleting) return;
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Title is required.');
      return;
    }

    const input: TaskInput = { title: cleanTitle, description, priority, status, deadline };
    setSaving(true);
    setError(null);
    try {
      if (id) await updateTask(id, input);
      else await createTask(input);
      router.back();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the task.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!id || saving || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteTask(id);
      router.back();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete the task.');
      setDeleting(false);
    }
  }

  function confirmDelete() {
    Alert.alert('Delete task?', 'This action cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void remove() },
    ]);
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={theme.colors.primary} size="large" /></View>;
  }

  return (
    <SafeAreaView edges={['bottom']} style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={96} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <ErrorBanner message={error} />
          <Input
            editable={!saving && !deleting}
            label="Title"
            maxLength={200}
            onChangeText={setTitle}
            placeholder="What needs to be done?"
            value={title}
          />
          <Input
            editable={!saving && !deleting}
            label="Description"
            maxLength={2000}
            multiline
            onChangeText={setDescription}
            placeholder="Add details (optional)"
            value={description}
          />

          <SegmentedField
            label="Priority"
            options={priorities}
            value={priority}
            onChange={(value) => setPriority(value as TaskPriority)}
            disabled={saving || deleting}
          />

          {editing && (
            <SegmentedField
              label="Status"
              options={['pending', 'completed']}
              value={status}
              onChange={(value) => setStatus(value as TaskStatus)}
              disabled={saving || deleting}
            />
          )}

          <View style={styles.field}>
            <Text style={styles.label}>Deadline</Text>
            <View style={styles.deadlineRow}>
              <Button
                disabled={saving || deleting}
                label={deadline ?? 'Choose date'}
                onPress={() => {
                  Keyboard.dismiss();
                  setShowDatePicker(true);
                }}
                style={styles.dateButton}
                variant="secondary"
              />
              {deadline && (
                <Button
                  disabled={saving || deleting}
                  label="Clear"
                  onPress={() => setDeadline(null)}
                  variant="secondary"
                />
              )}
            </View>
            {showDatePicker && (
              <DateTimePicker
                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                mode="date"
                onChange={selectDate}
                value={deadline ? dateFromString(deadline) : new Date()}
              />
            )}
            {Platform.OS === 'ios' && showDatePicker && (
              <Button label="Done" onPress={() => setShowDatePicker(false)} variant="secondary" />
            )}
          </View>

          <View style={styles.footer}>
            <Button label="Save" loading={saving} disabled={deleting} onPress={() => void save()} />
            {editing && (
              <Button label="Delete" loading={deleting} disabled={saving} onPress={confirmDelete} variant="danger" />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type SegmentedFieldProps = {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
};

function SegmentedField({ label, options, value, onChange, disabled }: SegmentedFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.segmented}>
        {options.map((option) => {
          const selected = option === value;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: selected, disabled }}
              disabled={disabled}
              key={option}
              onPress={() => onChange(option)}
              style={[styles.segment, selected && styles.selectedSegment]}
            >
              <Text style={[styles.segmentText, selected && styles.selectedSegmentText]}>
                {option[0].toUpperCase() + option.slice(1)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: theme.colors.background, flex: 1 },
  flex: { flex: 1 },
  center: { alignItems: 'center', backgroundColor: theme.colors.background, flex: 1, justifyContent: 'center' },
  container: { gap: theme.spacing.lg, padding: theme.spacing.md, paddingBottom: theme.spacing.xl },
  field: { gap: theme.spacing.sm },
  label: { color: theme.colors.text, fontSize: theme.typography.small, fontWeight: '600' },
  segmented: { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: theme.radius.md, borderWidth: 1, flexDirection: 'row', overflow: 'hidden' },
  segment: { alignItems: 'center', flex: 1, justifyContent: 'center', minHeight: 48, paddingHorizontal: theme.spacing.sm },
  selectedSegment: { backgroundColor: theme.colors.primary },
  segmentText: { color: theme.colors.text, fontSize: theme.typography.small, fontWeight: '600' },
  selectedSegmentText: { color: theme.colors.surface },
  deadlineRow: { flexDirection: 'row', gap: theme.spacing.sm },
  dateButton: { flex: 1 },
  footer: { gap: theme.spacing.md, marginTop: theme.spacing.sm },
});
