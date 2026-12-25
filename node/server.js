// A small MCP server: two tools and one resource over a folder of notes.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { McpServer, ResourceTemplate } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import * as z from 'zod/v4';

// The model picks the name, so never let it leave the folder.
const NAME = z.string().regex(/^[a-z0-9-]{1,60}$/, "Use lowercase letters, numbers and dashes, like 'meeting-monday'.");

const text = (t) => ({ content: [{ type: 'text', text: t }] });
const fail = (t) => ({ ...text(t), isError: true });

export function createServer(dir = process.env.NOTES_DIR ?? join(import.meta.dirname, 'notes')) {
  const server = new McpServer({ name: 'notes', version: '1.0.0' });
  const file = (name) => join(dir, `${name}.md`);

  server.registerTool(
    'save_note',
    {
      description: 'Save a new note. Fails if a note with this name already exists.',
      inputSchema: z.object({ name: NAME, text: z.string() }),
    },
    async ({ name, text: body }) => {
      await mkdir(dir, { recursive: true });
      try {
        await writeFile(file(name), body, { flag: 'wx' });
      } catch (e) {
        if (e.code === 'EEXIST') return fail(`'${name}' already exists. Pick another name.`);
        throw e;
      }
      return text(`Saved ${name}`);
    },
  );

  server.registerTool(
    'search_notes',
    {
      description: 'Find notes that contain some text. Returns their names.',
      inputSchema: z.object({ query: z.string() }),
      outputSchema: z.object({ result: z.array(z.string()) }),
    },
    async ({ query }) => {
      const files = await readdir(dir).catch((e) => { if (e.code === 'ENOENT') return []; throw e; });
      const result = [];
      for (const f of files.filter((f) => f.endsWith('.md')).sort()) {
        const body = await readFile(join(dir, f), 'utf8');
        if (body.toLowerCase().includes(query.toLowerCase())) result.push(f.slice(0, -3));
      }
      return { ...text(result.join('\n') || 'No notes found'), structuredContent: { result } };
    },
  );

  server.registerTool(
    'list_notes',
    {
      description: 'List all saved notes. Returns their names, sorted.',
      inputSchema: z.object({}),
      outputSchema: z.object({ result: z.array(z.string()) }),
    },
    async () => {
      const files = await readdir(dir).catch((e) => {
        if (e.code === 'ENOENT') return [];
        throw e;
      });

      const result = files
        .filter((f) => f.endsWith('.md'))
        .map((f) => f.slice(0, -3))
        .sort();

      return {
        ...text(result.join('\n') || 'No notes found'),
        structuredContent: { result },
      };
    },
  );

  server.registerResource(
    'note',
    new ResourceTemplate('notes://{name}', { list: undefined }),
    { description: 'The full text of one note.', mimeType: 'text/markdown' },
    async (uri, { name }) => ({
      contents: [{ uri: uri.href, text: await readFile(file(NAME.parse(name)), 'utf8') }],
    }),
  );

  return server;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  serveStdio(() => createServer());
  console.error('notes server is running'); // stderr: stdout belongs to the protocol
}
