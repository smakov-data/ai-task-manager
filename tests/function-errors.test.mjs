import assert from 'node:assert/strict';
import test from 'node:test';

import {
  parseExtractedTasks,
  readFunctionErrorPayload,
  toAiApiError,
} from '../src/lib/function-errors.ts';

function responseLike(code) {
  return {
    json: async () => ({ error: { code, message: 'Server message' } }),
  };
}

test('reads an error from a React Native response-like context without instanceof Response', async () => {
  const payload = await readFunctionErrorPayload({ context: responseLike('RATE_LIMITED') });
  assert.equal(payload?.error.code, 'RATE_LIMITED');
});

test('uses an exact friendly message for an invalid AI response', async () => {
  const error = await toAiApiError({ context: responseLike('INVALID_LLM_RESPONSE') });
  assert.equal(error.code, 'INVALID_LLM_RESPONSE');
  assert.equal(error.message, 'The AI returned an invalid result. Please try again.');
});

test('uses an exact friendly message when the LLM is unavailable', async () => {
  const error = await toAiApiError({ context: { _bodyInit: JSON.stringify({ error: { code: 'LLM_UNAVAILABLE' } }) } });
  assert.equal(error.code, 'LLM_UNAVAILABLE');
  assert.equal(error.message, 'The AI service is temporarily unavailable. Please try again.');
});

test('uses an exact friendly message when the rate limit is reached', async () => {
  const error = await toAiApiError({ context: responseLike('RATE_LIMITED') });
  assert.equal(error.code, 'RATE_LIMITED');
  assert.equal(error.message, 'You have reached the AI limit. Please try again later.');
});

test('uses a network message when the function request has no response body', async () => {
  const error = await toAiApiError(new TypeError('Network request failed'));
  assert.equal(error.code, 'REQUEST_FAILED');
  assert.equal(error.message, 'Could not extract tasks. Check your connection and try again.');
});

test('rejects a garbage successful AI payload', () => {
  assert.equal(parseExtractedTasks({ tasks: [{ title: 'Broken output' }] }), null);
});

test('accepts a validated empty or populated task payload', () => {
  assert.deepEqual(parseExtractedTasks({ tasks: [] }), []);
  assert.equal(
    parseExtractedTasks({
      tasks: [{ title: 'Review report', description: '', priority: 'medium', deadline: '2026-12-22' }],
    })?.length,
    1,
  );
});
