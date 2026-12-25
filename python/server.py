"""A small MCP server: two tools and one resource over a folder of notes."""
import os
import re
from pathlib import Path

from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

NOTES = Path(os.environ.get("NOTES_DIR", Path(__file__).parent / "notes"))

mcp = MCPServer("notes")


def note_path(name: str) -> Path:
    # The model picks the name, so never let it leave the folder.
    if not re.fullmatch(r"[a-z0-9-]{1,60}", name):
        raise ToolError("Use lowercase letters, numbers and dashes in the name, like 'meeting-monday'.")
    return NOTES / f"{name}.md"


@mcp.tool()
def save_note(name: str, text: str) -> str:
    """Save a new note. Fails if a note with this name already exists."""
    path = note_path(name)
    NOTES.mkdir(parents=True, exist_ok=True)
    try:
        with path.open("x", encoding="utf-8") as f:
            f.write(text)
    except FileExistsError:
        raise ToolError(f"'{name}' already exists. Pick another name.") from None
    return f"Saved {name}"


@mcp.tool()
def search_notes(query: str) -> list[str]:
    """Find notes that contain some text. Returns their names."""
    return sorted(p.stem for p in NOTES.glob("*.md") if query.lower() in p.read_text(encoding="utf-8").lower())


@mcp.tool()
def list_notes() -> list[str]:
    """List all saved notes. Returns their names, sorted."""
    return sorted(p.stem for p in NOTES.glob("*.md"))


@mcp.resource("notes://{name}")
def read_note(name: str) -> str:
    """The full text of one note."""
    return note_path(name).read_text(encoding="utf-8")


if __name__ == "__main__":
    mcp.run()
