"""Topology canvas as the browser loads it: several scripts, one class."""

from types import SimpleNamespace

from fastapi.testclient import TestClient

CANVAS_SCRIPTS = (
    "/ui/topology_canvas_tools.js",
    "/ui/topology_canvas_viewport.js",
    "/ui/topology_canvas_links.js",
    "/ui/topology_canvas_devices.js",
    "/ui/topology_canvas.js",
)


def get_canvas(client: TestClient) -> SimpleNamespace:
    """Return the joined canvas scripts, in their loading order."""
    page = client.get("/ui/").text
    positions = [page.index(f'src="{script}"') for script in CANVAS_SCRIPTS]
    assert positions == sorted(positions)

    responses = [client.get(script) for script in CANVAS_SCRIPTS]
    return SimpleNamespace(
        status_code=max(response.status_code for response in responses),
        headers=responses[-1].headers,
        text="\n".join(response.text for response in responses),
    )
