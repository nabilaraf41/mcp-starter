---
description: Create a new MCP server from the Python or Node template
argument-hint: [what the server should do]
---

Create an MCP server that does this: $ARGUMENTS

1. If the request is empty, ask what the server should do. Use Python unless the user or the project prefers Node.
2. Copy the files from `${CLAUDE_PLUGIN_ROOT}/python` or `${CLAUDE_PLUGIN_ROOT}/node` into a new folder. Don't copy `node_modules`, `notes` or cache folders. Never overwrite an existing folder.
3. Replace the notes example with the tools the user needs. Keep it to the few tools they asked for.
4. Keep these habits from the template: check every argument that becomes a path, a command or a query; report problems the model can fix as tool errors; never print to stdout.
5. Rewrite the tests for the new tools, including the test that runs the server as a real process. Install the dependencies and run the tests.
6. Show the user the exact `claude mcp add` command with the absolute path. Don't run it for them.
