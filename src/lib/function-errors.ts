import type { ExtractedTask } from './types';

export type AiErrorCode =
  | 'UNAUTHORIZED'
  | 'INVALID_INPUT'
  | 'RATE_LIMITED'
  | 'LLM_UNAVAILABLE'
  | 'INVALID_LLM_RESPONSE'
  | 'REQUEST_FAILED';

type ErrorPayload = {
  error: {
    code: AiErrorCode;
    message?: string;
  };
};

const knownCodes = new Set<AiErrorCode>([
  'UNAUTHORIZED',
  'INVALID_INPUT',
  'RATE_LIMITED',
  'LLM_UNAVAILABLE',
  'INVALID_LLM_RESPONSE',
  'REQUEST_FAILED',
]);

export const friendlyMessages: Record<AiErrorCode, string> = {
  UNAUTHORIZED: 'Your session expired. Please sign in again.',
  INVALID_INPUT: 'Check the text and try again.',
  RATE_LIMITED: 'You have reached the AI limit. Please try again later.',
  LLM_UNAVAILABLE: 'The AI service is temporarily unavailable. Please try again.',
  INVALID_LLM_RESPONSE: 'The AI returned an invalid result. Please try again.',
  REQUEST_FAILED: 'Could not extract tasks. Check your connection and try again.',
};

export class AiApiError extends Error {
  readonly code: AiErrorCode;

  constructor(
    code: AiErrorCode,
    message = friendlyMessages[code],
  ) {
    super(message);
    this.code = code;
    this.name = 'AiApiError';
  }
}

function asErrorPayload(value: unknown): ErrorPayload | null {
  if (!value || typeof value !== 'object' || !('error' in value)) return null;
  const nestedError = (value as { error?: unknown }).error;
  if (!nestedError || typeof nestedError !== 'object' || !('code' in nestedError)) return null;
  const code = (nestedError as { code?: unknown }).code;
  if (typeof code !== 'string' || !knownCodes.has(code as AiErrorCode)) return null;
  const message = (nestedError as { message?: unknown }).message;
  return {
    error: {
      code: code as AiErrorCode,
      message: typeof message === 'string' ? message : undefined,
    },
  };
}

function parseJson(value: unknown): ErrorPayload | null {
  if (typeof value !== 'string') return asErrorPayload(value);
  try {
    return asErrorPayload(JSON.parse(value));
  } catch {
    return null;
  }
}

async function readResponseLike(value: unknown): Promise<ErrorPayload | null> {
  const direct = parseJson(value);
  if (direct) return direct;
  if (!value || typeof value !== 'object') return null;

  const responseLike = value as {
    json?: () => Promise<unknown>;
    text?: () => Promise<string>;
    body?: unknown;
    _bodyInit?: unknown;
  };

  if (typeof responseLike.json === 'function') {
    try {
      const payload = parseJson(await responseLike.json.call(value));
      if (payload) return payload;
    } catch {
      // Try React Native response body fallbacks below.
    }
  }

  if (typeof responseLike.text === 'function') {
    try {
      const payload = parseJson(await responseLike.text.call(value));
      if (payload) return payload;
    } catch {
      // Try React Native response body fallbacks below.
    }
  }

  return parseJson(responseLike.body) ?? parseJson(responseLike._bodyInit);
}

export async function readFunctionErrorPayload(error: unknown): Promise<ErrorPayload | null> {
  if (!error || typeof error !== 'object') return null;
  const context = 'context' in error ? (error as { context?: unknown }).context : undefined;

  if (context && typeof context === 'object' && 'clone' in context) {
    const clone = (context as { clone?: unknown }).clone;
    if (typeof clone === 'function') {
      try {
        const payload = await readResponseLike(clone.call(context));
        if (payload) return payload;
      } catch {
        // Some React Native Response implementations expose clone but cannot use it.
      }
    }
  }

  return (await readResponseLike(context)) ?? readResponseLike(error);
}

export async function toAiApiError(error: unknown): Promise<AiApiError> {
  const payload = await readFunctionErrorPayload(error);
  const code = payload?.error.code ?? 'REQUEST_FAILED';
  return new AiApiError(code);
}

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function parseExtractedTasks(value: unknown): ExtractedTask[] | null {
  if (!value || typeof value !== 'object' || !('tasks' in value)) return null;
  const tasks = (value as { tasks?: unknown }).tasks;
  if (!Array.isArray(tasks) || tasks.length > 20) return null;

  const valid = tasks.every((task) => {
    if (!task || typeof task !== 'object') return false;
    const candidate = task as Partial<ExtractedTask>;
    return (
      typeof candidate.title === 'string' &&
      candidate.title.trim().length >= 1 &&
      candidate.title.length <= 200 &&
      typeof candidate.description === 'string' &&
      candidate.description.length <= 2000 &&
      (candidate.priority === 'low' || candidate.priority === 'medium' || candidate.priority === 'high') &&
      (candidate.deadline === null ||
        (typeof candidate.deadline === 'string' && isRealDate(candidate.deadline)))
    );
  });

  return valid ? (tasks as ExtractedTask[]) : null;
}
