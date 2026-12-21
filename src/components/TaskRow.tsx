import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { theme } from '@/lib/theme';
import type { Task } from '@/lib/types';

type TaskRowProps = {
  task: Task;
  toggling: boolean;
  onPress: () => void;
  onToggle: () => void;
};

export function TaskRow({ task, toggling, onPress, onToggle }: TaskRowProps) {
  const completed = task.status === 'completed';
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Pressable
        accessibilityLabel={completed ? `Mark ${task.title} pending` : `Mark ${task.title} completed`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: completed, disabled: toggling }}
        disabled={toggling}
        hitSlop={8}
        onPress={(event) => {
          event.stopPropagation();
          onToggle();
        }}
        style={[styles.checkbox, completed && styles.checked, toggling && styles.toggling]}
      >
        {toggling ? (
          <ActivityIndicator color={completed ? theme.colors.surface : theme.colors.primary} size="small" />
        ) : (
          completed && <Text style={styles.checkmark}>✓</Text>
        )}
      </Pressable>
      <View style={styles.content}>
        <Text numberOfLines={2} style={[styles.title, completed && styles.completed]}>{task.title}</Text>
        <View style={styles.metaRow}>
          <Text style={styles.meta}>{task.priority[0].toUpperCase() + task.priority.slice(1)}</Text>
          {task.deadline && <Text style={styles.meta}>Due {task.deadline}</Text>}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: theme.spacing.md,
    minHeight: 72,
    padding: theme.spacing.md,
  },
  pressed: { opacity: 0.75 },
  checkbox: {
    alignItems: 'center',
    borderColor: theme.colors.primary,
    borderRadius: 7,
    borderWidth: 2,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  checked: { backgroundColor: theme.colors.primary },
  toggling: { opacity: 0.45 },
  checkmark: { color: theme.colors.surface, fontSize: 17, fontWeight: '700' },
  content: { flex: 1, gap: theme.spacing.sm },
  title: { color: theme.colors.text, fontSize: theme.typography.body, fontWeight: '600' },
  completed: { color: theme.colors.completed, textDecorationLine: 'line-through' },
  metaRow: { flexDirection: 'row', gap: theme.spacing.md },
  meta: { color: theme.colors.muted, fontSize: theme.typography.small },
});
