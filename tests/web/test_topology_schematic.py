"""The wiring diagram: chassis, numbered ports, backbone and radio grids."""

# ruff: noqa: E501 (the embedded script keeps one fixture per line)

import shutil
import subprocess

import pytest

SCRIPT = r"""
const assert = require('node:assert/strict');
const Schematic = require('./src/ohana_vision/web/static/topology_schematic.js');

const device = (device_id, kind = 'other') => ({device_id, label: device_id, kind});
const link = (source, target, kind = 'ethernet', bandwidth_mbps = 1000, metadata = {}) => ({
    link_id: `${source}-${target}`, source_device_id: source, target_device_id: target,
    kind, bandwidth_mbps: kind === 'ethernet' ? bandwidth_mbps : null, metadata,
});
const clients = Array.from({length: 15}, (_, index) => `wifi-${index}`);
const devices = [
    device('internet', 'internet'), device('box', 'router'), device('sw-a', 'switch'),
    device('sw-b', 'switch'), device('sw-side', 'switch'), device('sw-core', 'switch'),
    device('ap', 'access_point'), device('pc'), device('nas'), device('cam'), device('tv'),
    device('sensor'), device('spare'), ...clients.map(id => device(id)),
];
const links = [
    link('internet', 'box', 'ethernet', 5000),
    link('box', 'sw-a', 'ethernet', 10000),
    link('sw-a', 'tv', 'ethernet', 100),
    link('sw-a', 'ap'),
    link('sw-a', 'sw-b', 'ethernet', 10000),
    link('sw-b', 'sw-core', 'ethernet', 10000, {source_port: '8', target_port: '1'}),
    link('sw-b', 'sw-side', 'ethernet', 1000),
    link('sw-side', 'sensor', 'ethernet', 100),
    link('sw-core', 'pc', 'ethernet', 2500, {source_port: '3'}),
    link('sw-core', 'nas', 'ethernet', 1000, {source_port: '2'}),
    link('cam', 'box', 'ethernet', 1000, {target_port: 4}),
    link('pc', 'nas', 'logical', null),
    ...clients.map(id => link('ap', id, 'wifi')),
];
const clusterHubs = new Set(['ap']);
const result = Schematic.layout({devices, links, clusterHubs});
const {nodes, routes} = result;

// Every device and every declared link is on the map.
assert.equal(Object.keys(nodes).length, devices.length);
assert.equal(Object.keys(routes).length, links.length);

const box = id => {
    const n = nodes[id];
    return [n.x - n.width / 2, n.y - n.height / 2, n.x + n.width / 2, n.y + n.height / 2];
};
const ids = Object.keys(nodes);
for (const first of ids) for (const second of ids) {
    if (first >= second) continue;
    const [a, b] = [box(first), box(second)];
    assert(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1], `${first} overlaps ${second}`);
}

// No cable of the wiring runs through another device.
for (const item of links.filter(l => l.kind !== 'logical')) {
    const points = routes[item.link_id].points;
    for (let index = 1; index < points.length; index += 1) {
        const [a, b] = [points[index - 1], points[index]];
        for (const id of ids) {
            if (id === item.source_device_id || id === item.target_device_id) continue;
            const [x1, y1, x2, y2] = box(id);
            assert(!(Math.max(a.x, b.x) > x1 + 1 && Math.min(a.x, b.x) < x2 - 1
                && Math.max(a.y, b.y) > y1 + 1 && Math.min(a.y, b.y) < y2 - 1),
                `${item.link_id} crosses ${id}`);
        }
    }
}

// The backbone runs straight down, from the fastest uplink to the next.
for (const id of ['box-sw-a', 'sw-a-sw-b', 'sw-b-sw-core']) {
    assert.equal(new Set(routes[id].points.map(point => point.x)).size, 1, id);
}
assert.equal(nodes['sw-side'].y, nodes['sw-b'].y);
assert(nodes['sw-core'].y > nodes['sw-b'].y);
assert.equal(nodes.internet.variant, 'source');

// Chassis get a socket per cable, at both ends between two chassis.
const numbers = id => Object.fromEntries(routes[id].ports.map(port => [port.deviceId, port.number]));
assert.deepEqual(numbers('sw-b-sw-core'), {'sw-b': '8', 'sw-core': '1'});
assert.deepEqual(numbers('sw-a-tv'), {'sw-a': null});
assert.deepEqual(numbers('cam-box'), {box: '4'});
assert.equal(routes['sw-b-sw-side'].ports.length, 2);
assert(nodes.nas.x < nodes.pc.x, 'equipment follows the port order');

// Capacity is written on cables only.
assert.equal(routes['internet-box'].speed.text, '5G');
assert.equal(routes['sw-core-pc'].speed.text, '2,5G');
assert.equal(routes['sw-a-tv'].speed.text, '100M');
assert.equal(routes['ap-wifi-0'].speed, null);
assert.equal(routes['ap-wifi-0'].ports.length, 0);

// Radio clients form a named grid headed by their hub.
assert(clients.every(id => nodes[id].variant === 'chip' && routes[`ap-${id}`].comb));
assert.deepEqual(result.groups.map(group => [group.hubId, group.count]), [['ap', 15]]);

// A folded hub leaves no grid behind.
const folded = Schematic.layout({
    devices: devices.filter(item => !item.device_id.startsWith('wifi-')), links, clusterHubs,
});
assert.equal(folded.groups.length, 0);
assert(folded.nodes.ap);
"""


def test_wiring_diagram_places_ports_backbone_and_radio_grids():
    node = shutil.which("node")
    if node is None:
        pytest.skip("Node is required for the JavaScript layout regression")
    result = subprocess.run(
        [node, "-e", SCRIPT],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    assert result.returncode == 0, result.stderr
