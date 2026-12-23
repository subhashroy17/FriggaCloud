import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { MongoClient, ObjectId } from 'mongodb';

const uri = process.env.MONGODB_TEST_URI ?? 'mongodb://127.0.0.1:27017';
const serverPath = fileURLToPath(new URL('../src/server.js', import.meta.url));

async function startApi(database) {
  const child = spawn(process.execPath, [serverPath], {
    env: { ...process.env, PORT: '0', MONGODB_URI: uri, MONGODB_DATABASE: database },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let output = '';
  const url = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error(`Express did not start. ${output}`));
    }, 5000);
    child.on('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
    child.on('exit', (code) => {
      clearTimeout(timeout);
      reject(new Error(`Express exited with ${code}. ${output}`));
    });
    child.stderr.on('data', (chunk) => { output += chunk; });
    child.stdout.on('data', (chunk) => {
      output += chunk;
      const match = output.match(/API listening at (http:\/\/127\.0\.0\.1:\d+)/);
      if (match) {
        clearTimeout(timeout);
        resolve(match[1]);
      }
    });
  });
  return { child, url };
}

async function stopApi(api) {
  if (!api || api.child.exitCode !== null || api.child.signalCode !== null) return;
  const exited = once(api.child, 'exit');
  api.child.kill();
  await exited;
}

function send(url, method, body) {
  return fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('issue workflow persists in MongoDB and rejects invalid requests', { timeout: 20000 }, async () => {
  const database = `frigga_test_${randomUUID().replaceAll('-', '')}`;
  const mongo = new MongoClient(uri, { serverSelectionTimeoutMS: 2500 });
  let api;
  let connected = false;

  try {
    await mongo.connect();
    connected = true;
    api = await startApi(database);
    assert.deepEqual(await (await fetch(`${api.url}/api/issues`)).json(), []);

    const emptyTitle = await send(`${api.url}/api/issues`, 'POST', { title: '   ' });
    assert.equal(emptyTitle.status, 400);
    const invalidPriority = await send(`${api.url}/api/issues`, 'POST', { title: 'Valid', priority: 'urgent' });
    assert.equal(invalidPriority.status, 400);
    const malformed = await fetch(`${api.url}/api/issues`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
    });
    assert.equal(malformed.status, 400);
    assert.deepEqual(await (await fetch(`${api.url}/api/issues`)).json(), []);

    const created = await send(`${api.url}/api/issues`, 'POST', { title: ' Login bug ', priority: 'high' });
    assert.equal(created.status, 201);
    const issue = await created.json();
    assert.equal(issue.status, 'open');
    assert.equal(issue.title, 'Login bug');
    const stored = await mongo.db(database).collection('issues').findOne({ _id: new ObjectId(issue.id) });
    assert.equal(stored.title, issue.title);

    await stopApi(api);
    api = await startApi(database);
    const listUrl = `${api.url}/api/issues`;
    const issueUrl = `${listUrl}/${issue.id}`;
    assert.deepEqual(await (await fetch(listUrl)).json(), [issue]);
    assert.equal((await send(issueUrl, 'PATCH', { status: 'unknown' })).status, 400);
    assert.equal((await send(issueUrl, 'PATCH', { title: 'Edited title', status: 'in-progress' })).status, 200);
    const resolved = await send(issueUrl, 'PATCH', { status: 'resolved' });
    assert.equal(resolved.status, 200);
    const updated = await resolved.json();
    assert.equal(updated.title, 'Edited title');
    assert.equal(updated.createdAt, issue.createdAt);
    assert.deepEqual(await (await fetch(`${listUrl}?status=open`)).json(), []);
    assert.deepEqual(await (await fetch(`${listUrl}?status=resolved`)).json(), [updated]);
    assert.equal((await fetch(`${listUrl}?status=unknown`)).status, 400);

    assert.equal((await fetch(`${listUrl}/incorrect`, { method: 'DELETE' })).status, 400);
    assert.equal((await fetch(issueUrl, { method: 'DELETE' })).status, 204);
    assert.equal((await fetch(issueUrl, { method: 'DELETE' })).status, 404);
    assert.equal((await send(issueUrl, 'PATCH', { status: 'open' })).status, 404);
    assert.deepEqual(await (await fetch(listUrl)).json(), []);
  } finally {
    await stopApi(api);
    try {
      if (connected) await mongo.db(database).dropDatabase();
    } finally {
      await mongo.close();
    }
  }
});
