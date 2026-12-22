// Run with npm test (node --test). Vite excludes this file from the production build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { request } from './api.js';

function mockFetch(response = { ok: true, status: 200, json: async () => ({}) }) {
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return response; };
  return calls;
}

test('falsy JSON bodies are sent, not dropped', async () => {
  for (const body of [false, 0, '', null]) {
    const calls = mockFetch();
    await request('/flag', { method: 'PUT', body });
    assert.equal(calls[0].init.body, JSON.stringify(body), `body ${JSON.stringify(body)}`);
    assert.equal(calls[0].init.headers['Content-Type'], 'application/json');
  }
});

test('no body argument sends no body and no Content-Type', async () => {
  const calls = mockFetch();
  await request('/items');
  assert.equal(calls[0].url, '/api/items');
  assert.equal(calls[0].init.body, undefined);
  assert.equal('Content-Type' in calls[0].init.headers, false);
});

test('a JSON null error response retains the HTTP status', async () => {
  mockFetch(new Response('null', { status: 502 }));
  await assert.rejects(request('/items'), {
    message: 'ERROR', status: 502, code: undefined, fields: [],
  });
});

test('error responses carry code, fields and status', async () => {
  const fields = [{ field: 'name', type: 'missing', message: 'Field required' }];
  mockFetch({ ok: false, status: 422, json: async () => ({ error: { code: 'VALIDATION_ERROR', message: '入力内容を確認してください。', fields } }) });
  await assert.rejects(request('/items', { method: 'POST', body: {} }), error => {
    assert.equal(error.code, 'VALIDATION_ERROR');
    assert.equal(error.status, 422);
    assert.deepEqual(error.fields, fields);
    return true;
  });
});
