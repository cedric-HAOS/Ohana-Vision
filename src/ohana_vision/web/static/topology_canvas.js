"use strict";

class TopologyCanvas extends TopologyCanvasDevices {
    static SVG_NAMESPACE = "http://www.w3.org/2000/svg";

    static DEVICE_WIDTH = 220;

    static DEVICE_HEIGHT = 128;

    static COMPACT_DEVICE_WIDTH = 124;

    static COMPACT_DEVICE_HEIGHT = 98;

    static DEVICE_LABEL_MAX_WIDTH = 128;

    static COMPACT_DEVICE_LABEL_MAX_WIDTH = 104;

    static DEVICE_LABEL_MIN_FONT_SIZE = 13;

    /**
     * Icon-node geometry. Equipment is drawn as an icon tile with its
     * label underneath; the card is only an invisible hit area.
     */
    static ICON_NODE_REGULAR = {
        width: 124,
        height: 108,
        tile: 58,
        iconSize: 34,
        labelY: 90,
        labelMaxWidth: 116,
    };

    static ICON_NODE_COMPACT = {
        width: 96,
        height: 88,
        tile: 46,
        iconSize: 28,
        labelY: 70,
        labelMaxWidth: 90,
    };

    static ICON_NODE_TILE_TOP = 4;

    static CLUSTER_HEIGHT = 26;

    static CLUSTER_MIN_CHILDREN = 3;

    /** Below this px/unit scale, compact node labels are hidden. */
    static FAR_LABEL_SCALE = 0.6;

    static MIN_ZOOM = 0.55;

    static MAX_ZOOM = 3;

    static ZOOM_STEP = 1.2;

    static ROUTE_CORNER_RADIUS = 10;

    constructor({
        container,
        layoutLabel,
        showError,
        hideError,
        onDeviceSelected,
    }) {
        super();

        if (!container) {
            throw new Error(
                "TopologyCanvas requires a container element.",
            );
        }

        this.onDeviceSelected = onDeviceSelected;
        this.selectedDeviceId = null;

        this.svg = null;
        this.initialViewBox = null;
        this.viewBox = null;

        this.dragging = false;
        this.dragStart = null;
        this.dragViewBoxStart = null;
        this.activePointers = new Map();
        this.pinchDistance = null;

        this.container = container;
        this.layoutLabel = layoutLabel;
        this.showError = showError;
        this.hideError = hideError;

        this.topology = null;
        this.layout = null;
        this.deviceIndex = new Map();
        this.radioDeviceKinds = new Map();
        this.deviceHealth = {};
        this.devicePresence = {};
        this.collapsedRadioGroups = {
            wifi: false,
            zwave: false,
        };
        this.positions = {};
        this.schematic = null;
        this.radioHubOf = new Map();
        this.hubChildren = new Map();
        this.collapsedHubs = new Set();
        this.searchQuery = "";
        this.onlyProblems = false;
        this.problemCursor = -1;
        this.problemButton = null;
        this.farLabels = false;
        // The reading help stays folded until requested: it used to
        // cover the left of the map on wide screens.
        this.toolsPanelCollapsed = true;
        this.resizeObserver = new ResizeObserver(() => {
            if (!this.svg || !this.viewBox) {
                return;
            }

            // A view left as fitted follows the size of its container.
            const untouched = ["x", "y", "width", "height"].every(
                (key) => this.viewBox[key] === this.initialViewBox[key],
            );

            if (untouched) {
                this.fitContentToViewport();
                return;
            }

            this.applyViewBox();
        });
    }

    render(
        topology,
        deviceHealth = {},
        devicePresence = {},
    ) {
        this.topology = topology;
        this.deviceHealth = deviceHealth;
        this.devicePresence = devicePresence;
        this.deviceIndex = this.createDeviceIndex(
            topology.devices ?? [],
        );
        this.radioDeviceKinds =
            this.createRadioDeviceKindIndex(
                topology.devices ?? [],
                topology.links ?? [],
            );
        this.createRadioHubIndex(
            topology.devices ?? [],
            topology.links ?? [],
        );
        this.layout = this.selectLayout(
            topology.layouts ?? [],
        );

        if (!this.layout) {
            this.renderEmpty(
                "En attente de la configuration transmise par Ohana-Agent.",
            );
            return;
        }

        this.updateLayoutLabel();
        this.hideError?.();

        this.schematic = this.buildSchematic(topology);
        this.positions = Object.fromEntries(
            Object.entries(this.schematic.nodes).map(
                ([deviceId, node]) => (
                    [deviceId, {x: node.x, y: node.y}]
                ),
            ),
        );

        const svg = this.createSvg(this.layout);

        this.svg = svg;
        this.initializeViewport(this.layout);
        this.attachNavigationEvents(svg);
        this.applyViewBox();

        const positions = this.positions;

        this.renderLinks(
            svg,
            topology.links ?? [],
            positions,
        );
        this.renderDevices(
            svg,
            topology.devices ?? [],
            positions,
        );
        this.renderGroupLabels(svg);

        const toolsPanel = this.createToolsPanel();

        this.container.replaceChildren(svg, toolsPanel);

        this.resizeObserver.disconnect();
        this.resizeObserver.observe(this.container);

        window.requestAnimationFrame(() => {
            this.fitVisibleDeviceLabels(svg);
            this.fitContentToViewport();
            this.syncFlowDots();
            this.applyFilters();

            if (this.selectedDeviceId) {
                this.setSelectedDevice(
                    this.selectedDeviceId,
                );
            }
        });
    }

    /**
     * Place the visible equipment as a wiring diagram.
     */
    buildSchematic(topology) {
        return window.TopologySchematic.layout({
            devices: (topology.devices ?? []).filter(
                (device) => !this.isDeviceHidden(device),
            ),
            links: topology.links ?? [],
            positions: this.layout.positions ?? {},
            clusterHubs: new Set(this.hubChildren.keys()),
        });
    }

    /**
     * Reconcile health and presence on the existing SVG.
     *
     * Realtime observations must not recreate the canvas because the
     * topology entrance animations would restart for every device.
     */
    updateStatus(
        deviceHealth = {},
        devicePresence = {},
    ) {
        this.deviceHealth = deviceHealth;
        this.devicePresence = devicePresence;

        if (!this.svg || !this.topology) {
            return;
        }

        for (const group of this.svg.querySelectorAll(
            ".topology-device",
        )) {
            const device = this.deviceIndex.get(
                group.dataset.deviceId,
            );

            if (device) {
                this.updateDeviceStatus(group, device);
            }
        }

        for (const group of this.svg.querySelectorAll(
            ".topology-link",
        )) {
            const link = (
                this.topology.links ?? []
            ).find(
                (candidate) => candidate.link_id
                    === group.dataset.linkId,
            );

            if (!link) {
                continue;
            }

            this.replaceStatusClass(
                group,
                "topology-link--health-",
                this.linkHealth(link),
            );
        }

        this.applyFilters();
    }

    updateDeviceStatus(group, device) {
        const health = this.deviceStatus(device);
        const presence = this.devicePresenceStatus(device);
        const compact = this.isCompactDevice(device);

        this.replaceStatusClass(
            group,
            "topology-device--health-",
            health,
        );
        this.replaceStatusClass(
            group,
            "topology-device--presence-",
            presence,
        );

        if (presence) {
            group.dataset.presenceStatus = presence;
        } else {
            delete group.dataset.presenceStatus;
        }

        const healthIndicator = group.querySelector(
            ".topology-device__health",
        );

        if (healthIndicator) {
            this.replaceStatusClass(
                healthIndicator,
                "topology-device__health--",
                health,
            );
            const healthLabel = healthIndicator.querySelector(
                ".topology-device__health-label",
            );

            if (healthLabel) {
                healthLabel.textContent = this.healthShortLabel(
                    health,
                    true,
                );
            }
        }

        let presenceIndicator = group.querySelector(
            ".topology-device__presence",
        );

        if (presence && !presenceIndicator) {
            presenceIndicator = this.createPresenceIndicator(
                presence,
                compact,
                device,
            );
            group.append(presenceIndicator);
        } else if (!presence && presenceIndicator) {
            presenceIndicator.remove();
            presenceIndicator = null;
        }

        if (presenceIndicator) {
            this.replaceStatusClass(
                presenceIndicator,
                "topology-device__presence--",
                presence,
            );
            const presenceLabel =
                this.formatPresenceStatus(presence);

            presenceIndicator.setAttribute(
                "aria-label",
                presenceLabel,
            );
            const title = presenceIndicator.querySelector("title");

            if (title) {
                title.textContent = presenceLabel;
            }
        }

        const labels = [
            device.label,
            this.formatKind(device.kind),
            this.formatHealthStatus(health),
            presence
                ? this.formatPresenceStatus(presence)
                : null,
        ].filter(Boolean);

        group.setAttribute("aria-label", labels.join(", "));
        const title = group.querySelector("title");

        if (title) {
            title.replaceWith(
                this.createDeviceTitle(
                    device,
                    health,
                    presence,
                ),
            );
        }
    }

    replaceStatusClass(element, prefix, status) {
        for (const className of [...element.classList]) {
            if (className.startsWith(prefix)) {
                element.classList.remove(className);
            }
        }

        if (status) {
            element.classList.add(`${prefix}${status}`);
        }
    }


    renderError(message) {
        this.container.innerHTML = `
            <p class="empty-state">
                Impossible d’afficher la topologie.
            </p>
        `;

        this.showError?.(message);
    }

    renderEmpty(message) {
        this.container.innerHTML = `
            <p class="empty-state">
                ${this.escapeHtml(message)}
            </p>
        `;

        if (this.layoutLabel) {
            this.layoutLabel.textContent = "—";
        }

        this.hideError?.();
    }

    createDeviceIndex(devices) {
        return new Map(
            devices.map((device) => [
                device.device_id,
                device,
            ]),
        );
    }

    createRadioDeviceKindIndex(devices, links) {
        const supportedKinds = new Set([
            "wifi",
            "zwave",
        ]);
        const structuralKinds = new Set([
            "internet",
            "router",
            "switch",
            "access_point",
            "server",
            "raspberry_pi",
            "home_assistant",
            "computer",
            "storage",
        ]);
        const deviceLinks = new Map();

        for (const link of links) {
            for (const deviceId of [
                link.source_device_id,
                link.target_device_id,
            ]) {
                if (!deviceLinks.has(deviceId)) {
                    deviceLinks.set(deviceId, []);
                }

                deviceLinks.get(deviceId).push(link);
            }
        }

        const radioDevices = new Map();

        for (const device of devices) {
            const linksForDevice =
                deviceLinks.get(device.device_id) ?? [];
            const linkKinds = new Set(
                linksForDevice.map((link) => (
                    String(link.kind ?? "").toLowerCase()
                )),
            );

            if (
                structuralKinds.has(device.kind)
                || linkKinds.size !== 1
            ) {
                continue;
            }

            const [kind] = linkKinds;

            if (supportedKinds.has(kind)) {
                radioDevices.set(device.device_id, kind);
            }
        }

        return radioDevices;
    }

    radioDeviceCount(kind) {
        return [...this.radioDeviceKinds.values()]
            .filter((deviceKind) => deviceKind === kind)
            .length;
    }

    radioGroupKind(device) {
        return this.radioDeviceKinds.get(
            typeof device === "string"
                ? device
                : device?.device_id,
        );
    }

    isCompactDevice(device) {
        return Boolean(this.radioGroupKind(device));
    }

    isDeviceHidden(device) {
        const groupKind = this.radioGroupKind(device);
        const deviceId = typeof device === "string"
            ? device
            : device?.device_id;
        const hubId = this.radioHubOf.get(deviceId);

        return Boolean(
            (
                groupKind
                && this.collapsedRadioGroups[groupKind]
            )
            || (hubId && this.collapsedHubs.has(hubId)),
        );
    }

    /**
     * Index the structural device each radio device hangs from.
     *
     * A hub that serves enough radio devices gets a cluster badge that
     * folds or unfolds its whole group.
     */
    createRadioHubIndex(devices, links) {
        this.radioHubOf = new Map();
        this.hubChildren = new Map();

        for (const link of links) {
            const sourceRadio = this.radioDeviceKinds.has(
                link.source_device_id,
            );
            const targetRadio = this.radioDeviceKinds.has(
                link.target_device_id,
            );

            if (sourceRadio === targetRadio) {
                continue;
            }

            const hubId = sourceRadio
                ? link.target_device_id
                : link.source_device_id;
            const childId = sourceRadio
                ? link.source_device_id
                : link.target_device_id;

            if (this.radioHubOf.has(childId)) {
                continue;
            }

            this.radioHubOf.set(childId, hubId);

            if (!this.hubChildren.has(hubId)) {
                this.hubChildren.set(hubId, []);
            }

            this.hubChildren.get(hubId).push(childId);
        }

        for (const [hubId, children] of [
            ...this.hubChildren.entries(),
        ]) {
            if (
                children.length
                < TopologyCanvas.CLUSTER_MIN_CHILDREN
            ) {
                this.hubChildren.delete(hubId);

                for (const childId of children) {
                    this.radioHubOf.delete(childId);
                }
            }
        }

        for (const hubId of [...this.collapsedHubs]) {
            if (!this.hubChildren.has(hubId)) {
                this.collapsedHubs.delete(hubId);
            }
        }
    }

    isClusterHub(device) {
        const deviceId = typeof device === "string"
            ? device
            : device?.device_id;

        return this.hubChildren.has(deviceId);
    }

    /**
     * Geometry of one node, in node-local coordinates. Chassis and
     * radio clients are wide boxes, other equipment is an icon tile.
     */
    nodeGeometry(device) {
        const deviceId = typeof device === "string"
            ? device
            : device?.device_id;
        const node = this.schematic?.nodes[deviceId];
        const variant = node?.variant ?? "tile";

        if (variant === "unit" || variant === "chip") {
            const {width, height} = node;
            const unit = variant === "unit";

            return {
                variant,
                width,
                height,
                tileX: 0,
                tileY: 0,
                tileWidth: width,
                tileHeight: height,
                tileRadius: unit ? 10 : 9,
                haloPad: 3,
                haloRadius: 12,
                centerX: width / 2,
                centerY: height / 2,
                labelX: unit ? 72 : 12,
                labelY: unit ? 27 : 26,
                labelAnchor: "start",
                labelMaxWidth: unit ? width - 90 : width - 34,
                badgeX: width - 3,
                badgeY: 3,
                presenceX: unit ? width - 3 : width - 13,
                presenceY: unit ? height - 3 : height / 2,
                clusterX: width - 70,
                clusterY: 20,
            };
        }

        const base = TopologyCanvas.ICON_NODE_REGULAR;
        const tileTop = TopologyCanvas.ICON_NODE_TILE_TOP;
        const source = variant === "source";
        const tileX = source ? 4 : (base.width - base.tile) / 2;
        const extra = !source && this.isClusterHub(device)
            ? TopologyCanvas.CLUSTER_HEIGHT
            : 0;

        return {
            ...base,
            variant,
            width: source ? node.width : base.width,
            height: source ? node.height : base.height + extra,
            tileX,
            tileY: tileTop,
            tileWidth: base.tile,
            tileHeight: base.tile,
            tileRadius: 16,
            haloPad: 7,
            haloRadius: 22,
            centerX: tileX + base.tile / 2,
            centerY: tileTop + base.tile / 2,
            labelX: source ? 72 : base.width / 2,
            labelY: source ? 38 : base.labelY,
            labelAnchor: source ? "start" : "middle",
            labelMaxWidth: source ? 78 : base.labelMaxWidth,
            badgeX: tileX + base.tile - 3,
            badgeY: tileTop + 3,
            presenceX: tileX + base.tile - 3,
            presenceY: tileTop + base.tile - 3,
            clusterX: base.width / 2,
            clusterY: base.labelY + 14,
        };
    }

    deviceDimensions(device) {
        const geometry = this.nodeGeometry(device);

        return {
            width: geometry.width,
            height: geometry.height,
            labelMaxWidth: geometry.labelMaxWidth,
        };
    }

    selectLayout(layouts) {
        if (layouts.length === 0) {
            return null;
        }

        return (
            layouts.find(
                (layout) => layout.kind === "physical",
            )
            ?? layouts[0]
        );
    }

    createSvg(layout) {
        const svg = this.createSvgElement("svg");

        svg.classList.add("topology-canvas");
        svg.setAttribute(
            "viewBox",
            `0 0 ${layout.canvas_width} `
            + `${layout.canvas_height}`,
        );
        svg.setAttribute("role", "img");
        svg.setAttribute(
            "aria-label",
            "Carte graphique de l’infrastructure Ohana-House",
        );
        svg.setAttribute(
            "preserveAspectRatio",
            "xMidYMid meet",
        );

        svg.append(
            this.createDefinitions(),
            this.createLayer("topology-canvas__units"),
            this.createLayer("topology-canvas__links"),
            this.createLayer("topology-canvas__devices"),
        );

        return svg;
    }

    createDefinitions() {
        const definitions = this.createSvgElement("defs");

        const filter = this.createSvgElement("filter");

        filter.setAttribute("id", "device-shadow");
        filter.setAttribute("x", "-30%");
        filter.setAttribute("y", "-30%");
        filter.setAttribute("width", "160%");
        filter.setAttribute("height", "180%");

        const shadow = this.createSvgElement(
            "feDropShadow",
        );

        shadow.setAttribute("dx", "0");
        shadow.setAttribute("dy", "10");
        shadow.setAttribute("stdDeviation", "12");
        shadow.setAttribute(
            "flood-color",
            "rgb(0 0 0 / 35%)",
        );

        filter.append(shadow);
        definitions.append(
            filter,
            this.createDirectionMarker(
                "topology-arrow-end",
            ),
        );

        return definitions;
    }


    createDirectionMarker(markerId) {
        const marker = this.createSvgElement("marker");

        marker.setAttribute("id", markerId);
        marker.setAttribute("viewBox", "0 0 10 10");
        marker.setAttribute("refX", "8");
        marker.setAttribute("refY", "5");
        marker.setAttribute("markerWidth", "7");
        marker.setAttribute("markerHeight", "7");
        marker.setAttribute("orient", "auto-start-reverse");
        marker.setAttribute("markerUnits", "strokeWidth");

        const arrow = this.createSvgElement("path");

        arrow.classList.add("topology-link__arrow");
        arrow.setAttribute(
            "d",
            "M 1 1 L 9 5 L 1 9 z",
        );
        arrow.setAttribute("fill", "context-stroke");

        marker.append(arrow);

        return marker;
    }

    createLayer(className) {
        const layer = this.createSvgElement("g");

        layer.classList.add(className);

        return layer;
    }

    updateLayoutLabel() {
        if (!this.layoutLabel || !this.layout) {
            return;
        }

        this.layoutLabel.textContent =
            this.layout.label;
    }

    normalizeClassName(value) {
        return String(value ?? "other")
            .trim()
            .toLowerCase()
            .replaceAll("_", "-")
            .replace(/[^a-z0-9-]/g, "");
    }

    formatKind(value) {
        const labels = {
            internet: "Internet",
            router: "Passerelle",
            switch: "Switch",
            access_point: "Point d’accès",
            server: "Serveur",
            raspberry_pi: "Raspberry Pi",
            home_assistant: "Home Assistant",
            camera: "Caméra",
            smart_device: "Objet connecté",
            zwave_module: "Module Z-Wave",
            solar: "Solaire",
            computer: "Ordinateur",
            storage: "Stockage",
            other: "Équipement",
        };

        return labels[value] ?? this.formatMetadataLabel(
            value ?? "other",
        );
    }

    formatMetadataLabel(value) {
        const normalized = String(value ?? "")
            .replaceAll("_", " ")
            .trim();

        if (!normalized) {
            return "";
        }

        return (
            normalized.charAt(0).toUpperCase()
            + normalized.slice(1)
        );
    }

    selectDevice(deviceId) {
        this.setSelectedDevice(deviceId);
        this.onDeviceSelected?.(deviceId);
    }

    setSelectedDevice(deviceId) {
        this.selectedDeviceId = deviceId;

        const devices = this.container.querySelectorAll(
            ".topology-device",
        );
        const links = this.container.querySelectorAll(
            ".topology-link",
        );
        const connectedDeviceIds = new Set([deviceId]);
        const path = this.pathToInternet(deviceId);

        for (const pathDeviceId of path.deviceIds) {
            connectedDeviceIds.add(pathDeviceId);
        }

        for (const link of links) {
            const onPath = path.linkIds.has(
                link.dataset.linkId,
            );
            const connected =
                onPath
                || link.dataset.sourceDeviceId === deviceId
                || link.dataset.targetDeviceId === deviceId;

            link.classList.toggle(
                "topology-link--path",
                onPath,
            );
            link.classList.toggle(
                "topology-link--focused",
                connected,
            );
            link.classList.toggle(
                "topology-link--dimmed",
                !connected,
            );

            if (connected) {
                connectedDeviceIds.add(
                    link.dataset.sourceDeviceId,
                );
                connectedDeviceIds.add(
                    link.dataset.targetDeviceId,
                );
            }
        }

        for (const device of devices) {
            const selected =
                device.dataset.deviceId === deviceId;
            const connected = connectedDeviceIds.has(
                device.dataset.deviceId,
            );

            device.classList.toggle(
                "topology-device--selected",
                selected,
            );
            device.classList.toggle(
                "topology-device--connected",
                connected && !selected,
            );
            device.classList.toggle(
                "topology-device--path",
                path.deviceIds.has(device.dataset.deviceId)
                && !selected,
            );
            device.classList.toggle(
                "topology-device--dimmed",
                !connected,
            );

            device.setAttribute(
                "aria-selected",
                String(selected),
            );
        }
    }

    /**
     * Shortest chain of links between a device and the Internet node.
     */
    pathToInternet(deviceId) {
        const empty = {
            deviceIds: new Set(),
            linkIds: new Set(),
        };
        const links = this.topology?.links ?? [];
        const target = (this.topology?.devices ?? []).find(
            (device) => device.kind === "internet",
        );

        if (!target || !deviceId || !this.deviceIndex.has(deviceId)) {
            return empty;
        }

        const adjacency = new Map();

        for (const link of links) {
            if (
                this.isDeviceHidden(link.source_device_id)
                || this.isDeviceHidden(link.target_device_id)
            ) {
                continue;
            }

            for (const [from, to] of [
                [link.source_device_id, link.target_device_id],
                [link.target_device_id, link.source_device_id],
            ]) {
                if (!adjacency.has(from)) {
                    adjacency.set(from, []);
                }

                adjacency.get(from).push({
                    to,
                    linkId: link.link_id,
                });
            }
        }

        const previous = new Map([[deviceId, null]]);
        const queue = [deviceId];

        while (queue.length > 0) {
            const current = queue.shift();

            if (current === target.device_id) {
                break;
            }

            for (const edge of adjacency.get(current) ?? []) {
                if (!previous.has(edge.to)) {
                    previous.set(edge.to, {
                        from: current,
                        linkId: edge.linkId,
                    });
                    queue.push(edge.to);
                }
            }
        }

        if (!previous.has(target.device_id)) {
            return empty;
        }

        const result = {
            deviceIds: new Set([target.device_id]),
            linkIds: new Set(),
        };
        let cursor = target.device_id;

        while (previous.get(cursor)) {
            const step = previous.get(cursor);

            result.linkIds.add(step.linkId);
            result.deviceIds.add(step.from);
            cursor = step.from;
        }

        return result;
    }

    createSvgElement(tagName) {
        return document.createElementNS(
            TopologyCanvas.SVG_NAMESPACE,
            tagName,
        );
    }

    escapeHtml(value) {
        const element = document.createElement("div");

        element.textContent = String(value ?? "");

        return element.innerHTML;
    }
}

window.TopologyCanvas = TopologyCanvas;
