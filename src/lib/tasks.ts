import { supabase } from './supabase';
import type { ExtractedTask, Task, TaskInput } from './types';

export async function listTasks(): Promise<Task[]> {
  const { data, error } = await supabase.from('tasks').select('*');
  if (error) throw error;

  return (data as Task[]).sort((a, b) => {
    if (a.status !== b.status) return a.status === 'pending' ? -1 : 1;
    if (a.deadline !== b.deadline) {
      if (a.deadline === null) return 1;
      if (b.deadline === null) return -1;
      return a.deadline.localeCompare(b.deadline);
    }
    return b.created_at.localeCompare(a.created_at);
  });
}

export async function getTask(id: string): Promise<Task> {
  const { data, error } = await supabase.from('tasks').select('*').eq('id', id).single();
  if (error) throw error;
  return data as Task;
}

export async function createTask(input: TaskInput): Promise<void> {
  const { error } = await supabase.from('tasks').insert(input);
  if (error) throw error;
}

export async function createExtractedTasks(tasks: ExtractedTask[]): Promise<void> {
  const rows: TaskInput[] = tasks.map((task) => ({ ...task, status: 'pending' }));
  const { error } = await supabase.from('tasks').insert(rows);
  if (error) throw error;
}

export async function updateTask(id: string, input: TaskInput): Promise<void> {
  const { error } = await supabase.from('tasks').update(input).eq('id', id);
  if (error) throw error;
}

export async function deleteTask(id: string): Promise<void> {
  const { error } = await supabase.from('tasks').delete().eq('id', id);
  if (error) throw error;
}

export async function setTaskStatus(id: string, status: Task['status']): Promise<void> {
  const { error } = await supabase.from('tasks').update({ status }).eq('id', id);
  if (error) throw error;
}
