"use strict";

/**
 * Wiring-diagram placement of the infrastructure map.
 *
 * Pure geometry, without any DOM access. Switches and gateways are
 * chassis with one port per cable, the backbone runs down the left,
 * wired equipment hangs under its port and radio clients are listed in
 * a grid beside the row of their hub.
 */
class TopologySchematic {
    static RADIO_KINDS = new Set(["wifi", "zwave", "zigbee"]);

    static CHASSIS_KINDS = new Set(["router", "switch"]);

    static UNIT = {
        height: 60,
        minWidth: 280,
        firstPort: 190,
        portGap: 132,
        endPad: 70,
        trunkX: 44,
    };

    static TILE = {width: 124, height: 108, top: 4, half: 29};

    static HUB_EXTRA_HEIGHT = 26;

    static SOURCE = {width: 150, height: 66};

    static CHIP = {
        height: 42,
        minWidth: 130,
        maxWidth: 200,
        gapX: 14,
        gapY: 16,
        maxColumns: 5,
    };

    static DROP = 44;

    static ROW_GAP = 76;

    static SIDE_GAP = 90;

    static BLOCK_GAP = 80;

    /**
     * Place every device and route every link.
     *
     * `positions` only orders equipment without a port number and
     * `clusterHubs` names the hubs that carry a fold badge.
     */
    static layout({
        devices = [],
        links = [],
        positions = {},
        clusterHubs = new Set(),
    } = {}) {
        return new TopologySchematic(
            devices,
            links,
            positions,
            clusterHubs,
        ).build();
    }

    static portNumber(link, deviceId) {
        const key = link.source_device_id === deviceId
            ? "source_port"
            : "target_port";
        const value = String(link.metadata?.[key] ?? "").trim();

        return value || null;
    }

    static speedText(link) {
        const bandwidth = Number(link.bandwidth_mbps);

        if (!Number.isFinite(bandwidth) || bandwidth <= 0) {
            return null;
        }

        return bandwidth >= 1000
            ? `${String(bandwidth / 1000).replace(".", ",")}G`
            : `${bandwidth}M`;
    }

    constructor(devices, links, positions, clusterHubs) {
        this.devices = new Map(
            devices.map((device) => [device.device_id, device]),
        );
        this.links = links.filter((link) => (
            this.devices.has(link.source_device_id)
            && this.devices.has(link.target_device_id)
        ));
        this.positions = positions;
        this.clusterHubs = clusterHubs;

        this.adjacency = new Map(
            [...this.devices.keys()].map((id) => [id, []]),
        );

        for (const link of this.links) {
            this.adjacency.get(link.source_device_id).push({
                id: link.target_device_id,
                link,
            });
            this.adjacency.get(link.target_device_id).push({
                id: link.source_device_id,
                link,
            });
        }

        this.children = new Map(
            [...this.devices.keys()].map((id) => [id, []]),
        );
        this.uplink = new Map();
        this.treeLinks = new Set();

        this.nodes = {};
        this.routes = {};
        this.groups = [];
    }

    build() {
        const roots = this.buildForest();
        let y = 0;

        for (const root of roots) {
            y = this.placeTree(root, y);
        }

        this.placeOrphans(y);
        this.routeExtraLinks();

        return {
            nodes: this.nodes,
            routes: this.routes,
            groups: this.groups,
            bounds: this.bounds(),
        };
    }

    isRadio(link) {
        return TopologySchematic.RADIO_KINDS.has(link.kind);
    }

    degree(id) {
        return this.adjacency.get(id).length;
    }

    label(id) {
        return String(this.devices.get(id).label ?? id);
    }

    /** Spanning trees that prefer a cable over a radio link. */
    buildForest() {
        const rank = {internet: 0, router: 1, switch: 2};
        const candidates = [...this.devices.keys()]
            .filter((id) => this.degree(id) > 0)
            .sort((first, second) => (
                (rank[this.devices.get(first).kind] ?? 3)
                    - (rank[this.devices.get(second).kind] ?? 3)
                || this.degree(second) - this.degree(first)
                || this.label(first).localeCompare(this.label(second))
            ));
        const visited = new Set();
        const roots = [];

        const attach = (parent, {id, link}) => {
            visited.add(id);
            this.children.get(parent).push(id);
            this.uplink.set(id, {parent, link});
            this.treeLinks.add(link.link_id);
        };

        for (const root of candidates) {
            if (visited.has(root)) {
                continue;
            }

            roots.push(root);
            visited.add(root);

            const component = [root];
            let cursor = 0;
            let attachedRadio = true;

            while (attachedRadio) {
                for (; cursor < component.length; cursor += 1) {
                    const current = component[cursor];

                    for (const edge of this.adjacency.get(current)) {
                        if (!visited.has(edge.id) && !this.isRadio(edge.link)) {
                            attach(current, edge);
                            component.push(edge.id);
                        }
                    }
                }

                attachedRadio = false;

                for (const current of [...component]) {
                    for (const edge of this.adjacency.get(current)) {
                        if (!visited.has(edge.id)) {
                            attach(current, edge);
                            component.push(edge.id);
                            attachedRadio = true;
                        }
                    }
                }
            }
        }

        return roots;
    }

    /** Radio clients without anything behind them go to the grid. */
    combChildren(id) {
        return this.children.get(id).filter((child) => (
            this.isRadio(this.uplink.get(child).link)
            && this.children.get(child).length === 0
        ));
    }

    wiredChildren(id) {
        const comb = new Set(this.combChildren(id));

        return this.children.get(id).filter((child) => !comb.has(child));
    }

    isUnit(id) {
        return this.wiredChildren(id).length > 0
            || (
                TopologySchematic.CHASSIS_KINDS.has(
                    this.devices.get(id).kind,
                )
                && this.degree(id) > 0
            );
    }

    subtreeSize(id) {
        return this.children.get(id).reduce(
            (total, child) => total + this.subtreeSize(child),
            1,
        );
    }

    /** The busiest uplink carries the backbone down to the next row. */
    unitChildren(id) {
        const bandwidth = (child) => Number(
            this.uplink.get(child).link.bandwidth_mbps ?? 0,
        );

        return this.wiredChildren(id)
            .filter((child) => this.isUnit(child))
            .sort((first, second) => (
                bandwidth(second) - bandwidth(first)
                || this.subtreeSize(second) - this.subtreeSize(first)
                || this.label(first).localeCompare(this.label(second))
            ));
    }

    /** Column then row declared by the Agent's layout. */
    order(id) {
        const position = this.positions[id] ?? {};

        return [
            Number(position.x ?? position.column ?? 0),
            Number(position.y ?? position.row ?? 0),
        ];
    }

    /** Equipment under one chassis, in port order when it is known. */
    leafChildren(id) {
        const key = (child) => {
            const link = this.uplink.get(child).link;
            const port = Number.parseInt(
                TopologySchematic.portNumber(link, id),
                10,
            );
            return [
                Number.isFinite(port) ? port : Number.MAX_SAFE_INTEGER,
                this.combChildren(child).length > 0
                    || this.clusterHubs.has(child) ? 1 : 0,
                ...this.order(child),
            ];
        };

        return this.wiredChildren(id)
            .filter((child) => !this.isUnit(child))
            .sort((first, second) => {
                const left = key(first);
                const right = key(second);
                const index = left.findIndex(
                    (value, position) => value !== right[position],
                );

                return index === -1
                    ? this.label(first).localeCompare(this.label(second))
                    : left[index] - right[index];
            });
    }

    unitWidth(leafCount) {
        const unit = TopologySchematic.UNIT;

        return Math.max(
            unit.minWidth,
            leafCount === 0
                ? 0
                : unit.firstPort
                    + (leafCount - 1) * unit.portGap
                    + unit.endPad,
        );
    }

    addNode(id, variant, left, top, width, height) {
        this.nodes[id] = {
            variant,
            x: left + width / 2,
            y: top + height / 2,
            width,
            height,
        };
    }

    tileHeight(id) {
        return TopologySchematic.TILE.height + (
            this.clusterHubs.has(id)
                ? TopologySchematic.HUB_EXTRA_HEIGHT
                : 0
        );
    }

    addRoute(link, points, portEnds = [], speedAt = null) {
        const radio = this.isRadio(link);
        const speed = radio ? null : TopologySchematic.speedText(link);

        this.routes[link.link_id] = {
            points,
            comb: false,
            ports: radio ? [] : portEnds.map(({deviceId, x, y}) => ({
                deviceId,
                x,
                y,
                number: TopologySchematic.portNumber(link, deviceId),
            })),
            speed: speed && speedAt ? {...speedAt, text: speed} : null,
        };
    }

    placeTree(root, startY) {
        const {trunkX} = TopologySchematic.UNIT;
        let top = root;
        let y = startY;
        let feed = null;
        const only = this.children.get(root);

        // Internet sits above the gateway rather than being a chassis.
        if (
            this.devices.get(root).kind === "internet"
            && only.length === 1
            && this.isUnit(only[0])
        ) {
            const {width, height} = TopologySchematic.SOURCE;

            this.addNode(root, "source", trunkX - 33, y, width, height);
            feed = {
                parent: root,
                link: this.uplink.get(only[0]).link,
                fromY: y + 62,
            };
            top = only[0];
            y += height + TopologySchematic.DROP;
        }

        if (!this.isUnit(top)) {
            this.addNode(
                top,
                "tile",
                0,
                y,
                TopologySchematic.TILE.width,
                this.tileHeight(top),
            );

            return y + this.tileHeight(top) + TopologySchematic.ROW_GAP;
        }

        while (top) {
            const row = this.placeRow(top, y, feed);

            y = row.bottom + TopologySchematic.ROW_GAP;
            feed = row.feed;
            top = row.next;
        }

        return y;
    }

    /**
     * One backbone chassis, its side chassis and their radio grids.
     */
    placeRow(spineId, startY, feed) {
        const unit = TopologySchematic.UNIT;
        const tile = TopologySchematic.TILE;
        const [next = null, ...sides] = this.unitChildren(spineId);
        const row = [{id: spineId}];

        const collect = (id, depth) => {
            row.push({id, parent: this.uplink.get(id).parent, depth});

            for (const child of this.unitChildren(id)) {
                collect(child, depth + 1);
            }
        };

        for (const side of sides) {
            collect(side, 1);
        }

        // Cables that skip over a neighbour need a lane above the row.
        const lanes = row.filter((entry, index) => (
            index > 0 && entry.parent !== row[index - 1].id
        )).length;
        const top = startY + Math.max(0, lanes - 3) * 14;
        let cursor = 0;
        let bottom = top + unit.height;

        for (const entry of row) {
            const leaves = this.leafChildren(entry.id);
            const width = this.unitWidth(leaves.length);

            entry.left = cursor;
            entry.width = width;
            entry.leaves = leaves;
            this.addNode(
                entry.id,
                "unit",
                cursor,
                top,
                width,
                unit.height,
            );
            cursor += width + TopologySchematic.SIDE_GAP;

            leaves.forEach((leaf, index) => {
                const link = this.uplink.get(leaf).link;
                const portX = entry.left
                    + unit.firstPort
                    + index * unit.portGap;
                const tileTop = top + unit.height + TopologySchematic.DROP;
                const height = this.tileHeight(leaf);

                this.addNode(
                    leaf,
                    "tile",
                    portX - tile.width / 2,
                    tileTop,
                    tile.width,
                    height,
                );
                this.addRoute(
                    link,
                    [
                        {x: portX, y: top + unit.height},
                        {x: portX, y: tileTop + tile.top},
                    ],
                    [{
                        deviceId: entry.id,
                        x: portX,
                        y: top + unit.height,
                    }],
                    {x: portX + 10, y: top + unit.height + 29},
                );
                bottom = Math.max(bottom, tileTop + height);
            });
        }

        if (feed) {
            this.routeBackbone(feed, spineId, top);
        }

        this.routeSides(row, top);
        bottom = this.placeRadioGrids(row, top, bottom, cursor);

        return {
            bottom,
            next,
            feed: next && {
                parent: spineId,
                link: this.uplink.get(next).link,
                fromY: top + unit.height,
            },
        };
    }

    routeBackbone(feed, childId, childTop) {
        const {trunkX} = TopologySchematic.UNIT;
        const ends = [{deviceId: childId, x: trunkX, y: childTop}];

        if (this.nodes[feed.parent].variant === "unit") {
            ends.push({deviceId: feed.parent, x: trunkX, y: feed.fromY});
        }

        this.addRoute(
            feed.link,
            [
                {x: trunkX, y: feed.fromY},
                {x: trunkX, y: childTop},
            ],
            ends,
            {x: trunkX + 18, y: (feed.fromY + childTop) / 2 + 4},
        );
    }

    routeSides(row, top) {
        const {height, trunkX} = TopologySchematic.UNIT;
        let lane = 0;

        row.forEach((entry, index) => {
            if (index === 0) {
                return;
            }

            const link = this.uplink.get(entry.id).link;
            const parent = row.find(
                (candidate) => candidate.id === entry.parent,
            );

            if (parent === row[index - 1]) {
                const y = top + height / 2;
                const from = parent.left + parent.width;

                this.addRoute(
                    link,
                    [{x: from, y}, {x: entry.left, y}],
                    [
                        {deviceId: parent.id, x: from, y},
                        {deviceId: entry.id, x: entry.left, y},
                    ],
                    {x: (from + entry.left) / 2 - 8, y: y - 10},
                );
                return;
            }

            const from = parent.left + parent.width - 40 - lane * 30;
            const to = entry.left + trunkX;
            const laneY = top - 20 - lane * 14;

            lane += 1;
            this.addRoute(
                link,
                [
                    {x: from, y: top},
                    {x: from, y: laneY},
                    {x: to, y: laneY},
                    {x: to, y: top},
                ],
                [
                    {deviceId: parent.id, x: from, y: top},
                    {deviceId: entry.id, x: to, y: top},
                ],
                {x: to - 40, y: laneY - 6},
            );
        });
    }

    chipWidth(ids) {
        const chip = TopologySchematic.CHIP;
        const longest = Math.max(
            ...ids.map((id) => Array.from(this.label(id)).length),
        );

        return Math.min(
            chip.maxWidth,
            Math.max(chip.minWidth, longest * 8 + 46),
        );
    }

    placeRadioGrids(row, top, rowBottom, cursor) {
        const chip = TopologySchematic.CHIP;
        const tile = TopologySchematic.TILE;
        const hubs = row
            .flatMap((entry) => [entry.id, ...entry.leaves])
            .filter((id) => this.combChildren(id).length > 0);

        if (hubs.length === 0) {
            return rowBottom;
        }

        const last = row.at(-1);
        const lastLeaf = last.leaves.at(-1);
        let blockLeft = cursor
            - TopologySchematic.SIDE_GAP
            + TopologySchematic.BLOCK_GAP;
        let bottom = rowBottom;
        let under = 0;

        hubs.forEach((hubId, hubIndex) => {
            const members = this.combChildren(hubId)
                .sort((first, second) => {
                    const [firstX, firstY] = this.order(first);
                    const [secondX, secondY] = this.order(second);

                    return firstY - secondY
                        || firstX - secondX
                        || this.label(first)
                            .localeCompare(this.label(second));
                });
            const width = this.chipWidth(members);
            const columns = Math.min(
                chip.maxColumns,
                Math.ceil(Math.sqrt(members.length * 1.5)),
            );
            const spineX = blockLeft - 22;
            const hub = this.nodes[hubId];
            const hubLeaves = hub.variant === "tile";
            const beside = hubLeaves && hubs.length === 1 && hubId === lastLeaf;
            let lead;

            if (beside) {
                const y = hub.y - hub.height / 2 + tile.top + tile.half;

                lead = [{x: hub.x + tile.half, y}, {x: spineX, y}];
            } else {
                // Below every label, so the cable crosses nothing.
                const y = rowBottom + 14 + under * 10;
                const fromX = hubLeaves
                    ? hub.x
                    : hub.x + hub.width / 2 - 16 - hubIndex * 6;

                under += 1;
                lead = [
                    {x: fromX, y: hub.y + hub.height / 2},
                    {x: fromX, y},
                    {x: spineX, y},
                ];
                bottom = Math.max(bottom, y);
            }

            this.groups.push({
                hubId,
                kind: this.uplink.get(members[0]).link.kind,
                x: blockLeft,
                y: top + 14,
                count: members.length,
            });

            members.forEach((id, index) => {
                const left = blockLeft
                    + (index % columns) * (width + chip.gapX);
                const chipTop = top
                    + 34
                    + Math.floor(index / columns) * (chip.height + chip.gapY);
                const link = this.uplink.get(id).link;
                const busY = chipTop - 9;

                this.addNode(id, "chip", left, chipTop, width, chip.height);
                this.addRoute(link, [
                    ...lead,
                    {x: spineX, y: busY},
                    {x: left + width / 2, y: busY},
                    {x: left + width / 2, y: chipTop},
                ]);
                this.routes[link.link_id].comb = true;
                bottom = Math.max(bottom, chipTop + chip.height);
            });

            blockLeft += columns * width
                + (columns - 1) * chip.gapX
                + TopologySchematic.BLOCK_GAP;
        });

        return bottom;
    }

    /** Equipment without any link still has to be on the map. */
    placeOrphans(y) {
        const tile = TopologySchematic.TILE;

        [...this.devices.keys()]
            .filter((id) => !this.nodes[id])
            .forEach((id, index) => {
                this.addNode(
                    id,
                    "tile",
                    index * (tile.width + 16),
                    y,
                    tile.width,
                    this.tileHeight(id),
                );
            });
    }

    /** Redundant or logical links run down a gutter left of the map. */
    routeExtraLinks() {
        const anchor = (id) => {
            const node = this.nodes[id];
            const tile = TopologySchematic.TILE;

            return node.variant === "tile"
                ? {
                    x: node.x - tile.half,
                    y: node.y - node.height / 2 + tile.top + tile.half,
                }
                : {x: node.x - node.width / 2, y: node.y};
        };
        const extra = this.links.filter(
            (link) => !this.treeLinks.has(link.link_id),
        );

        extra.forEach((link, index) => {
            const source = anchor(link.source_device_id);
            const target = anchor(link.target_device_id);
            const gutter = -30 - index * 14;
            const ends = [
                [link.source_device_id, source],
                [link.target_device_id, target],
            ]
                .filter(([id]) => this.nodes[id].variant === "unit")
                .map(([deviceId, point]) => ({deviceId, ...point}));

            this.addRoute(
                link,
                [
                    source,
                    {x: gutter, y: source.y},
                    {x: gutter, y: target.y},
                    target,
                ],
                ends,
            );
        });
    }

    bounds() {
        const xs = [];
        const ys = [];

        for (const node of Object.values(this.nodes)) {
            xs.push(node.x - node.width / 2, node.x + node.width / 2);
            ys.push(node.y - node.height / 2, node.y + node.height / 2);
        }

        for (const route of Object.values(this.routes)) {
            for (const point of route.points) {
                xs.push(point.x);
                ys.push(point.y);
            }
        }

        if (xs.length === 0) {
            return {x: 0, y: 0, width: 0, height: 0};
        }

        const x = Math.min(...xs);
        const y = Math.min(...ys);

        return {
            x,
            y,
            width: Math.max(...xs) - x,
            height: Math.max(...ys) - y,
        };
    }
}

if (typeof window !== "undefined") {
    window.TopologySchematic = TopologySchematic;
}

if (typeof module !== "undefined") {
    module.exports = TopologySchematic;
}
