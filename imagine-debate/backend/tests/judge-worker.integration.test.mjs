import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const worker = fileURLToPath(new URL('../judge-worker.ts', import.meta.url));
const key = 'test-service-only';
const model = 'gpt-oss:20b';

async function listen(server, port) {
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  return server.address().port;
}

test('a private worker picks up a pending debate and saves only a validated verdict', async (t) => {
  const debate = {
    id: '1234', topic: 'Synthetic motion', format_version: 'classic_v1', status: 'completed',
    appraisal_status: 'pending', appraisal_result: null, ended_reason: null, ranked: false,
    for_player_id: '00000000-0000-0000-0000-000000000001',
    against_player_id: '00000000-0000-0000-0000-000000000002',
  };
  let calls = 0;
  let ratings = 0;
  const requests = [];
  const mock = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    let body = '';
    for await (const part of req) body += part;
    const value = body ? JSON.parse(body) : {};
    const reply = (data, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    if (url.pathname === '/api/show') return reply({ capabilities: ['completion'] });
    if (url.pathname === '/api/chat') {
      requests.push(value);
      calls++;
      const score = n => ({ logic: n, evidence: n, rebuttal: n, clarity: n, conduct: n, total: 999 });
      const content = JSON.stringify({
        canary: '010707', winner: 'against', scores: { for: score(16), against: score(12) },
        summary: 'Synthetic result', feedback: { for: 'Test feedback', against: 'Test feedback' },
        confidence: 0.95, requires_stronger_review: false,
      });
      return reply({ model, done: true, done_reason: 'stop', message: { content, thinking: 'Private fixture' } });
    }
    if (req.headers.authorization !== 'Bearer ' + key) return reply({}, 401);
    if (url.pathname === '/rest/v1/debates' && req.method === 'GET') {
      if (url.searchParams.has('or')) return reply(debate.appraisal_status === 'pending' ? [{ id: debate.id }] : []);
      return reply(debate);
    }
    if (url.pathname === '/rest/v1/debates' && req.method === 'PATCH') {
      if (url.searchParams.get('appraisal_status') !== 'eq.' + debate.appraisal_status) return reply([]);
      if (debate.appraisal_status === 'processing' &&
          url.searchParams.get('appraisal_started_at') !== 'eq.' + debate.appraisal_started_at) return reply([]);
      Object.assign(debate, value);
      return reply({ id: debate.id });
    }
    if (url.pathname === '/rest/v1/messages') {
      return reply(['for', 'against'].map((side, i) => ({
        side, turn_index: i, content: 'Synthetic argument ' + i, sender_username: 'Private player ' + i,
      })));
    }
    if (url.pathname === '/rest/v1/rpc/apply_debate_result') {
      ratings++;
      debate.winning_side = value.p_winning_side;
      debate.ended_reason = value.p_ended_reason;
      return reply(null);
    }
    return reply({}, 404);
  });
  try {
    await listen(mock, 11434);
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error;
    t.skip('Local Ollama is using the test port.');
    return;
  }
  try {
    const review = () => run('deno', [
      'run', '--cached-only', '--no-lock', '--no-config',
      '--allow-env=SUPABASE_URL,SUPABASE_SERVICE_ROLE_KEY,SUPABASE_ANON_KEY',
      '--allow-net=127.0.0.1:11434', worker, '--once',
    ], {
      env: { ...process.env, SUPABASE_URL: 'http://127.0.0.1:11434', SUPABASE_SERVICE_ROLE_KEY: key },
      timeout: 15000, windowsHide: true,
    });
    await review();
    await review();
    assert.equal(calls, 1);
    assert.equal(ratings, 1);
    assert.equal(requests[0].model, model);
    assert.equal(requests[0].stream, false);
    assert.ok(requests[0].format.properties.scores);
    assert.ok(!JSON.stringify(requests).includes('Private player'));
    assert.equal(debate.appraisal_status, 'completed');
    assert.equal(debate.appraisal_result.scores.for.total, 80);
    assert.equal(debate.winning_side, 'for');
    assert.ok(!JSON.stringify(debate.appraisal_result).includes('Private fixture'));
  } finally {
    await new Promise(resolve => mock.close(resolve));
  }
});
