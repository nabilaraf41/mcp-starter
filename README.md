# mcp-starter

[![test](https://github.com/nabilaraf41/mcp-starter/actions/workflows/test.yml/badge.svg)](https://github.com/nabilaraf41/mcp-starter/actions/workflows/test.yml)

A small MCP server you can copy and change, in Python and in Node. An MCP server gives Claude, Cursor and other AI apps new tools.

Both versions use **v2 of the official SDK**. Many older templates are still on v1, where the names and imports are different.

![Both servers answering a real client](docs/demo.png)

## What's inside

The example keeps notes in a folder. It is short on purpose, and it shows the parts most servers need:

| | Example | What it shows |
|---|---|---|
| Tool that writes | `save_note` | checking input, never overwriting |
| Tool that reads | `search_notes` | returning structured data |
| Tool with no input | `list_notes` | an empty list is an answer, not an error |
| Resource | `notes://{name}` | giving the app something to read |
| Errors | "already exists, pick another name" | messages the model can act on |
| Tests | in memory, and as a real process | catching a stray `print()` before your users do |

## Python (3.11+)

```
git clone https://github.com/nabilaraf41/mcp-starter
cd mcp-starter/python
pip install -r requirements-dev.txt
python -m pytest
```

Add it to Claude Code, with the full path on your computer:

```
claude mcp add notes -- python /full/path/to/mcp-starter/python/server.py
```

## Node (20.11+)

```
git clone https://github.com/nabilaraf41/mcp-starter
cd mcp-starter/node
npm install
npm test
claude mcp add notes -- node /full/path/to/mcp-starter/node/server.js
```

Then ask Claude: *save a note called groceries: milk and eggs*. Type `/mcp` to check that it is connected.

Notes go in a `notes` folder next to the server. To use another folder, set `NOTES_DIR`.

## Make it yours

1. Rename the server and replace the two tools.
2. Write each tool's description for the model. It decides when to call a tool from that text.
3. Change the tests to match, and run them.

Or let Claude Code do it:

```
/plugin marketplace add nabilaraf41/mcp-starter
/plugin install mcp-starter@mcp-starter
/new-mcp-server look up the weather for a city
```

## Three easy mistakes

- **Printing to stdout.** That channel belongs to the protocol. Use `print(..., file=sys.stderr)` or `console.error`.
- **Trusting names from the model.** A name like `../../secret` can leave your folder. The template checks for it.
- **Returning an error as normal text.** The model thinks the tool worked. Raise `ToolError` in Python, or return `isError: true` in Node.

## Limits

This runs on your own computer. It has no login and no web hosting. For that, see the official docs for [Python](https://py.sdk.modelcontextprotocol.io/) and [TypeScript](https://ts.sdk.modelcontextprotocol.io/v2/).

## Licence

MIT
