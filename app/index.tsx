import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { ErrorBanner } from '@/components/ErrorBanner';
import { TaskRow } from '@/components/TaskRow';
import { supabase } from '@/lib/supabase';
import { listTasks, setTaskStatus } from '@/lib/tasks';
import { theme } from '@/lib/theme';
import type { Task } from '@/lib/types';

export default function TaskListScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ saved?: string | string[] }>();
  const savedParam = Array.isArray(params.saved) ? params.saved[0] : params.saved;
  const savedCount = savedParam ? Number(savedParam) : 0;
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (refresh = false) => {
    refresh ? setRefreshing(true) : setLoading(true);
    setError(null);
    try {
      setTasks(await listTasks());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load tasks.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function toggle(task: Task) {
    if (togglingId) return;
    setTogglingId(task.id);
    setError(null);
    try {
      await setTaskStatus(task.id, task.status === 'pending' ? 'completed' : 'pending');
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update the task.');
    } finally {
      setTogglingId(null);
    }
  }

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setError(null);
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      setError(signOutError.message);
      setSigningOut(false);
    }
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safeArea}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>MY WORK</Text>
          <Text style={styles.title}>Tasks</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button label="New task" onPress={() => router.push('/task')} style={styles.actionButton} />
        <Button label="Add with AI" onPress={() => router.push('/ai-input')} style={styles.actionButton} variant="secondary" />
      </View>
      <View style={styles.errorWrap}><ErrorBanner message={error} /></View>
      {savedCount > 0 && <Text style={styles.success}>{savedCount} {savedCount === 1 ? 'task' : 'tasks'} saved.</Text>}
      {loading && !refreshing ? (
        <View style={styles.center}><ActivityIndicator color={theme.colors.primary} size="large" /></View>
      ) : (
        <FlatList
          contentContainerStyle={[styles.list, tasks.length === 0 && styles.emptyList]}
          data={tasks}
          keyExtractor={(task) => task.id}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>No tasks yet</Text>
              <Text style={styles.emptyText}>Create your first task to start organizing your work.</Text>
            </View>
          }
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={theme.colors.primary} />}
          style={styles.taskList}
          renderItem={({ item }) => (
            <TaskRow
              onPress={() => router.push({ pathname: '/task', params: { id: item.id } })}
              onToggle={() => void toggle(item)}
              task={item}
              toggling={togglingId === item.id}
            />
          )}
        />
      )}
      <View style={styles.signOutWrap}>
        <Button label="Sign out" loading={signingOut} onPress={() => void signOut()} variant="secondary" />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { backgroundColor: theme.colors.background, flex: 1 },
  header: { paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.md },
  eyebrow: { color: theme.colors.primary, fontSize: theme.typography.small, fontWeight: '700', letterSpacing: 1.4 },
  title: { color: theme.colors.text, fontSize: theme.typography.title, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: theme.spacing.sm, padding: theme.spacing.md, paddingBottom: theme.spacing.sm },
  actionButton: { flex: 1 },
  errorWrap: { paddingHorizontal: theme.spacing.md },
  success: { color: theme.colors.success, fontSize: theme.typography.small, paddingHorizontal: theme.spacing.md, paddingTop: theme.spacing.sm },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  taskList: { flex: 1 },
  list: { gap: theme.spacing.sm, padding: theme.spacing.md, paddingBottom: theme.spacing.xl },
  emptyList: { flexGrow: 1 },
  empty: { alignItems: 'center', flex: 1, justifyContent: 'center', padding: theme.spacing.xl },
  emptyTitle: { color: theme.colors.text, fontSize: theme.typography.heading, fontWeight: '700', marginBottom: theme.spacing.sm },
  emptyText: { color: theme.colors.muted, fontSize: theme.typography.body, lineHeight: 24, textAlign: 'center' },
  signOutWrap: { borderTopColor: theme.colors.border, borderTopWidth: 1, padding: theme.spacing.md },
});
