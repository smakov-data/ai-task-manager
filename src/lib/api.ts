import { supabase } from './supabase';
import { AiApiError, parseExtractedTasks, toAiApiError } from './function-errors';
import type { ExtractedTask } from './types';

export async function extractTasks(text: string, today: string, timezone: string): Promise<ExtractedTask[]> {
  const { data, error } = await supabase.functions.invoke('extract-tasks', {
    body: { text, today, timezone },
  });

  if (error) {
    const apiError = await toAiApiError(error);
    if (apiError.code === 'UNAUTHORIZED') await supabase.auth.signOut({ scope: 'local' });
    throw apiError;
  }

  const tasks = parseExtractedTasks(data);
  if (!tasks) throw new AiApiError('INVALID_LLM_RESPONSE');

  return tasks;
}
