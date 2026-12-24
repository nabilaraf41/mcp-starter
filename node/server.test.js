import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';

import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { createMcpHandler } from '@modelcontextprotocol/server';

import { createServer } from './server.js';

let tmp, dir, client;
const call = (name, args) => client.callTool({ name, arguments: args });
const read = async (name) => (await client.readResource({ uri: `notes://${name}` })).contents[0].text;

beforeEach(async () => {
  tmp = await mkdtemp(join(tmpdir(), 'mcp-starter-'));
  dir = join(tmp, 'notes');
  const handler = createMcpHandler(() => createServer(dir));
  client = new Client({ name: 'test', version: '1.0.0' }, { versionNegotiation: { mode: 'auto' } });
  // In-process: nothing is sent to this address.
  await client.connect(new StreamableHTTPClientTransport(new URL('http://test.local/mcp'), {
    fetch: (url, init) => handler.fetch(new Request(url, init)),
  }));
});

afterEach(async () => {
  await client.close();
  await rm(tmp, { recursive: true });
});

test('save, search, read', async () => {
  assert.ok(!(await call('save_note', { name: 'groceries', text: 'Milk and Eggs' })).isError);
  assert.deepEqual((await call('search_notes', { query: 'eggs' })).structuredContent, { result: ['groceries'] });
  assert.equal(await read('groceries'), 'Milk and Eggs');
});

test('search before any note', async () => {
  assert.deepEqual((await call('search_notes', { query: 'x' })).structuredContent, { result: [] });
});

test('never overwrites', async () => {
  await call('save_note', { name: 'a', text: 'first' });
  const again = await call('save_note', { name: 'a', text: 'second' });
  assert.ok(again.isError);
  assert.match(again.content[0].text, /already exists/);
  assert.equal(await read('a'), 'first');
});

test('name cannot leave the folder', async () => {
  for (const name of ['../secret', 'C:\\secret', 'a/b', '', 'a\n']) {
    const result = await call('save_note', { name, text: 'x' });
    assert.ok(result.isError, JSON.stringify(name));
  }
  assert.ok(!existsSync(dir));
});

// The way Claude Code starts it. Also catches a stray console.log(), which breaks the protocol.
test('runs as a real process', async () => {
  const c = new Client({ name: 'test', version: '1.0.0' });
  await c.connect(new StdioClientTransport({
    command: process.execPath,
    args: [join(import.meta.dirname, 'server.js')],
    env: { NOTES_DIR: dir },
    stderr: 'ignore',
  }));
  await c.callTool({ name: 'save_note', arguments: { name: 'hello', text: 'hi' } });
  await c.close();
  assert.equal(await readFile(join(dir, 'hello.md'), 'utf8'), 'hi');
});

test('list notes sorted', async () => {
  await call('save_note', { name: 'zebra', text: 'last' });
  await call('save_note', { name: 'apple', text: 'first' });
  await call('save_note', { name: 'banana', text: 'middle' });

  const found = await call('list_notes', {});

  assert.deepEqual(found.structuredContent, {
    result: ['apple', 'banana', 'zebra'],
  });
});

test('list notes before any note', async () => {
  const found = await call('list_notes', {});

  assert.deepEqual(found.structuredContent, { result: [] });
});
