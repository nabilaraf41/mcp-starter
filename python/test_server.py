import pytest
from mcp import Client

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
