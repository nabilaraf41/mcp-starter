import sys

import pytest
from mcp import Client, StdioServerParameters

import server


@pytest.fixture
def anyio_backend():
    return "asyncio"


@pytest.fixture
async def client(tmp_path, monkeypatch):
    monkeypatch.setattr(server, "NOTES", tmp_path / "notes")
    async with Client(server.mcp) as c:
        yield c


@pytest.mark.anyio
async def test_save_search_read(client):
    saved = await client.call_tool("save_note", {"name": "groceries", "text": "Milk and Eggs"})
    assert not saved.is_error
    found = await client.call_tool("search_notes", {"query": "eggs"})
    assert found.structured_content == {"result": ["groceries"]}
    note = await client.read_resource("notes://groceries")
    assert note.contents[0].text == "Milk and Eggs"


@pytest.mark.anyio
async def test_search_before_any_note(client):
    found = await client.call_tool("search_notes", {"query": "x"})
    assert found.structured_content == {"result": []}


@pytest.mark.anyio
async def test_never_overwrites(client):
    await client.call_tool("save_note", {"name": "a", "text": "first"})
    again = await client.call_tool("save_note", {"name": "a", "text": "second"})
    assert again.is_error and "already exists" in again.content[0].text
    assert (await client.read_resource("notes://a")).contents[0].text == "first"


@pytest.mark.anyio
@pytest.mark.parametrize("name", ["../secret", "C:\\secret", "a/b", "", "a\n"])
async def test_name_cannot_leave_the_folder(client, name):
    result = await client.call_tool("save_note", {"name": name, "text": "x"})
    assert result.is_error
    assert not server.NOTES.exists()


@pytest.mark.anyio
async def test_runs_as_a_real_process(tmp_path):
    # The way Claude Code starts it. Also catches a stray print(), which breaks the protocol.
    params = StdioServerParameters(command=sys.executable, args=[server.__file__], env={"NOTES_DIR": str(tmp_path)})
    async with Client(params) as c:
        await c.call_tool("save_note", {"name": "hello", "text": "hi"})
    assert (tmp_path / "hello.md").read_text(encoding="utf-8") == "hi"


@pytest.mark.anyio
async def test_list_notes_sorted(client):
    await client.call_tool("save_note", {"name": "zebra", "text": "last"})
    await client.call_tool("save_note", {"name": "apple", "text": "first"})
    await client.call_tool("save_note", {"name": "banana", "text": "middle"})

    found = await client.call_tool("list_notes", {})
    assert found.structured_content == {
        "result": ["apple", "banana", "zebra"]
    }


@pytest.mark.anyio
async def test_list_notes_before_any_note(client):
    found = await client.call_tool("list_notes", {})
    assert found.structured_content == {"result": []}