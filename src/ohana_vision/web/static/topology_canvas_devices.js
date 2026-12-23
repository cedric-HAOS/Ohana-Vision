/** Devices of the topology map: icon nodes, labels, badges and health. */

class TopologyCanvasDevices extends TopologyCanvasLinks {
    renderDevices(svg, devices, positions) {
        const layer = svg.querySelector(
            ".topology-canvas__devices",
        );
        const chassisLayer = svg.querySelector(
            ".topology-canvas__units",
        );

        for (const [order, device] of devices.entries()) {
            const position = positions[device.device_id];

            if (!position) {
                continue;
            }

            if (this.isDeviceHidden(device)) {
                continue;
            }

            const renderedDevice = this.createDevice(
                device,
                position,
                order,
            );

            const unit = this.schematic
                .nodes[device.device_id]?.variant === "unit";

            (unit ? chassisLayer : layer).append(renderedDevice);
        }
    }

    fitVisibleDeviceLabels(svg) {
        for (const label of svg.querySelectorAll(
            ".topology-device__label",
        )) {
            this.fitDeviceLabel(label);
        }
    }

    createDevice(device, position, order = 0) {
        const dimensions = this.deviceDimensions(device);
        const width = dimensions.width;
        const height = dimensions.height;
        const compact = this.isCompactDevice(device);
        const normalizedKind = this.normalizeClassName(
            device.kind,
        );
        const radioGroupKind = this.radioGroupKind(device);
        const health = this.deviceStatus(device);
        const presence =
            this.devicePresenceStatus(device);

        const group = this.createSvgElement("g");

        group.classList.add(
            "topology-device",
            `topology-device--${normalizedKind}`,
            `topology-device--health-${health}`,
        );
        group.dataset.deviceId = device.device_id;

        if (compact) {
            group.classList.add("topology-device--compact");
        }

        if (radioGroupKind) {
            group.classList.add(
                `topology-device--radio-${radioGroupKind}`,
            );
            group.dataset.radioGroup = radioGroupKind;
        }

        if (presence) {
            group.classList.add(
                `topology-device--presence-${presence}`,
            );
            group.dataset.presenceStatus =
                presence;
        }

        group.style.setProperty(
            "--topology-order",
            order,
        );
        group.style.setProperty(
            "--topology-motion-delay",
            `${this.deviceMotionDelay(device.device_id)}s`,
        );
        group.setAttribute("tabindex", "0");

        if (device.device_id === this.selectedDeviceId) {
            group.classList.add(
                "topology-device--selected",
            );
        }
        group.setAttribute(
            "transform",
            `translate(`
            + `${position.x - width / 2} `
            + `${position.y - height / 2}`
            + `)`,
        );
        group.setAttribute("role", "button");
        group.setAttribute("aria-selected", "false");
        group.setAttribute(
            "aria-label",
            [
                device.label,
                this.formatKind(device.kind),
                this.formatHealthStatus(health),
                presence
                    ? this.formatPresenceStatus(
                        presence,
                    )
                    : null,
            ].filter(Boolean).join(", "),
        );

        const geometry = this.nodeGeometry(device);
        const title = this.createDeviceTitle(
            device,
            health,
            presence,
        );
        const halo = this.createIconNodeHalo(geometry);
        const card = this.createDeviceCard(
            width,
            height,
        );
        const tile = this.createIconNodeTile(geometry);
        const icon = geometry.iconSize
            ? this.createDeviceIcon(
                device.kind,
                compact,
                geometry,
            )
            : null;
        const label = this.createDeviceLabel(
            device.label,
            compact,
            geometry,
        );
        const healthIndicator =
            this.createHealthIndicator(
                health,
                compact,
                geometry,
            );
        const presenceIndicator =
            this.createPresenceIndicator(
                presence,
                compact,
                device,
            );

        group.classList.add(
            "topology-device--icon-node",
            `topology-device--${geometry.variant}`,
        );
        card.classList.add("topology-device__hit-area");
        card.removeAttribute("filter");

        group.append(
            title,
            halo,
            card,
            tile,
            ...(icon ? [icon] : []),
            label,
            ...(geometry.variant === "unit"
                ? [this.createUnitSubtitle(device, geometry)]
                : []),
            healthIndicator,
            ...(presenceIndicator
                ? [presenceIndicator]
                : []),
        );

        if (this.isClusterHub(device)) {
            group.append(
                this.createClusterBadge(device, geometry),
            );
        }
        group.addEventListener("click", (event) => {
            event.stopPropagation();
            this.selectDevice(device.device_id);
        });

        group.addEventListener("keydown", (event) => {
            if (
                event.key === "Enter"
                || event.key === " "
            ) {
                event.preventDefault();
                event.stopPropagation();
                this.selectDevice(device.device_id);
            }
        });

        group.addEventListener(
            "pointerdown",
            (event) => {
                event.stopPropagation();
            },
        );
        return group;
    }

    createUnitSubtitle(device, geometry) {
        const text = this.createSvgElement("text");

        text.classList.add("topology-device__subtitle");
        text.setAttribute("x", geometry.labelX);
        text.setAttribute("y", geometry.labelY + 18);
        text.textContent = this.formatKind(device.kind);

        return text;
    }

    deviceMotionDelay(deviceId) {
        const normalizedId = String(deviceId ?? "");
        let seed = 0;

        for (const character of normalizedId) {
            seed = (seed + character.codePointAt(0)) % 5;
        }

        return -(seed * 0.45);
    }


    createDeviceTitle(
        device,
        health,
        presence,
    ) {
        const title = this.createSvgElement("title");
        const details = [
            device.label,
            this.formatKind(device.kind),
            this.deviceRole(device),
            this.deviceTechnicalDetail(device),
            this.formatHealthStatus(health),
            presence
                ? this.formatPresenceStatus(
                    presence,
                )
                : null,
        ].filter(Boolean);

        title.textContent = details.join(" — ");

        return title;
    }

    devicePresenceStatus(device) {
        const presence =
            this.devicePresence[device.device_id];

        if (
            device.metadata
                ?.network_presence_enabled === false
        ) {
            return null;
        }

        if (!device.address && !presence) {
            return null;
        }

        return this.normalizePresenceStatus(
            presence?.status,
        );
    }

    normalizePresenceStatus(status) {
        const normalized = String(
            status ?? "unknown",
        ).toLowerCase();
        const supported = new Set([
            "present",
            "absent",
            "unknown",
        ]);

        return supported.has(normalized)
            ? normalized
            : "unknown";
    }

    formatPresenceStatus(status) {
        const labels = {
            present: "Présence réseau : présent",
            absent: "Présence réseau : absent",
            unknown: "Présence réseau : inconnue",
        };

        return labels[
            this.normalizePresenceStatus(status)
        ];
    }

    createPresenceIndicator(
        status,
        compact = false,
        device = null,
    ) {
        if (!status) {
            return null;
        }

        const geometry = device
            ? this.nodeGeometry(device)
            : null;

        const normalized =
            this.normalizePresenceStatus(status);
        const group = this.createSvgElement("g");

        group.classList.add(
            "topology-device__presence",
            `topology-device__presence--${normalized}`,
        );
        group.setAttribute(
            "transform",
            geometry
                ? `translate(${geometry.presenceX} `
                    + `${geometry.presenceY})`
                : compact
                    ? "translate(106 21)"
                    : "translate(198 25)",
        );
        group.setAttribute("role", "img");
        group.setAttribute(
            "aria-label",
            this.formatPresenceStatus(normalized),
        );

        const title = this.createSvgElement(
            "title",
        );
        title.textContent =
            this.formatPresenceStatus(normalized);

        const ring = this.createSvgElement(
            "circle",
        );
        ring.classList.add(
            "topology-device__presence-ring",
        );
        ring.setAttribute("r", 8);

        const indicator = this.createSvgElement(
            "circle",
        );
        indicator.classList.add(
            "topology-device__presence-indicator",
        );
        indicator.setAttribute("r", 4);

        group.append(
            title,
            ring,
            indicator,
        );

        return group;
    }

    createIconNodeHalo(geometry) {
        const halo = this.createSvgElement("rect");

        halo.classList.add("topology-device__halo");
        halo.setAttribute("x", geometry.tileX - geometry.haloPad);
        halo.setAttribute("y", geometry.tileY - geometry.haloPad);
        halo.setAttribute(
            "width",
            geometry.tileWidth + 2 * geometry.haloPad,
        );
        halo.setAttribute(
            "height",
            geometry.tileHeight + 2 * geometry.haloPad,
        );
        halo.setAttribute("rx", geometry.haloRadius);
        halo.setAttribute("ry", geometry.haloRadius);

        return halo;
    }

    createIconNodeTile(geometry) {
        const tile = this.createSvgElement("rect");

        tile.classList.add("topology-device__tile");
        tile.setAttribute("x", geometry.tileX);
        tile.setAttribute("y", geometry.tileY);
        tile.setAttribute("width", geometry.tileWidth);
        tile.setAttribute("height", geometry.tileHeight);
        tile.setAttribute("rx", geometry.tileRadius);
        tile.setAttribute("ry", geometry.tileRadius);

        return tile;
    }

    /**
     * Badge under a hub that folds or unfolds its radio devices.
     */
    createClusterBadge(device, geometry) {
        const children = this.hubChildren.get(
            device.device_id,
        ) ?? [];
        const collapsed = this.collapsedHubs.has(
            device.device_id,
        );
        const counts = new Map();

        for (const childId of children) {
            const kind = this.radioDeviceKinds.get(childId);

            counts.set(kind, (counts.get(kind) ?? 0) + 1);
        }

        const names = {
            wifi: "Wi-Fi",
            zwave: "Z-Wave",
        };
        const summary = [...counts.entries()]
            .map(([kind, count]) => (
                `${count} ${names[kind] ?? kind}`
            ))
            .join(" · ");
        const text = `${collapsed ? "▸" : "▾"} ${summary}`;
        const width = Math.max(
            64,
            Array.from(text).length * 7.4 + 18,
        );
        const group = this.createSvgElement("g");
        const background = this.createSvgElement("rect");
        const label = this.createSvgElement("text");
        const title = this.createSvgElement("title");

        group.classList.add("topology-device__cluster");
        group.classList.toggle(
            "topology-device__cluster--collapsed",
            collapsed,
        );
        group.setAttribute("role", "button");
        group.setAttribute("tabindex", "0");
        group.setAttribute(
            "aria-label",
            collapsed
                ? `Déplier ${summary}`
                : `Replier ${summary}`,
        );
        group.setAttribute(
            "transform",
            `translate(${geometry.clusterX - width / 2} `
            + `${geometry.clusterY})`,
        );

        title.textContent = collapsed
            ? `Déplier ${summary}`
            : `Replier ${summary}`;

        background.classList.add(
            "topology-device__cluster-background",
        );
        background.setAttribute("width", width);
        background.setAttribute("height", 20);
        background.setAttribute("rx", 10);

        label.classList.add("topology-device__cluster-label");
        label.setAttribute("x", width / 2);
        label.setAttribute("y", 10);
        label.setAttribute("text-anchor", "middle");
        label.textContent = text;

        group.append(title, background, label);

        const toggle = (event) => {
            event.stopPropagation();
            this.toggleHub(device.device_id);
        };

        group.addEventListener("click", toggle);
        group.addEventListener("keydown", (event) => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                toggle(event);
            }
        });
        group.addEventListener("pointerdown", (event) => {
            event.stopPropagation();
        });

        return group;
    }

    toggleHub(hubId) {
        if (this.collapsedHubs.has(hubId)) {
            this.collapsedHubs.delete(hubId);
        } else {
            this.collapsedHubs.add(hubId);
        }

        if (
            this.selectedDeviceId
            && this.isDeviceHidden(this.selectedDeviceId)
        ) {
            this.selectedDeviceId = null;
        }

        if (this.topology) {
            this.render(
                this.topology,
                this.deviceHealth,
                this.devicePresence,
            );
        }
    }

    createDeviceCard(width, height) {
        const card = this.createSvgElement("rect");

        card.classList.add("topology-device__card");
        card.setAttribute("width", width);
        card.setAttribute("height", height);
        card.setAttribute("rx", 18);
        card.setAttribute("ry", 18);
        card.setAttribute(
            "filter",
            "url(#device-shadow)",
        );

        return card;
    }

    createDeviceLabel(label, compact = false, geometry = null) {
        const text = this.createSvgElement("text");
        const normalizedLabel = String(label ?? "");
        const labelLength = Array.from(
            normalizedLabel,
        ).length;

        text.classList.add("topology-device__label");

        if (labelLength >= 17) {
            text.classList.add(
                "topology-device__label--long",
            );
        }

        if (labelLength >= 23) {
            text.classList.add(
                "topology-device__label--very-long",
            );
        }

        if (geometry) {
            text.setAttribute("x", geometry.labelX);
            text.setAttribute("y", geometry.labelY);

            if (geometry.labelAnchor === "middle") {
                text.setAttribute("text-anchor", "middle");
            }

            if (geometry.variant === "chip") {
                text.dataset.wrap = "true";
            }

            text.dataset.maxWidth = String(
                geometry.labelMaxWidth,
            );
        } else {
            text.setAttribute("x", compact ? 62 : 78);
            text.setAttribute("y", compact ? 80 : 58);

            if (compact) {
                text.setAttribute("text-anchor", "middle");
            }
        }
        text.dataset.fullLabel = normalizedLabel;
        text.dataset.compact = String(compact);
        text.textContent = normalizedLabel;

        return text;
    }

    fitDeviceLabel(text) {
        if (
            !text
            || typeof text.getComputedTextLength
                !== "function"
        ) {
            return;
        }

        const fullLabel = text.dataset.fullLabel
            ?? text.textContent
            ?? "";
        const maximumWidth =
            Number(text.dataset.maxWidth)
            || (
                text.dataset.compact === "true"
                    ? TopologyCanvas.COMPACT_DEVICE_LABEL_MAX_WIDTH
                    : TopologyCanvas.DEVICE_LABEL_MAX_WIDTH
            );
        let measuredWidth;

        try {
            measuredWidth = text.getComputedTextLength();
        } catch {
            return;
        }

        if (
            !Number.isFinite(measuredWidth)
            || measuredWidth <= maximumWidth
            || measuredWidth <= 0
        ) {
            return;
        }

        if (text.dataset.wrap === "true") {
            this.wrapDeviceLabel(text, fullLabel, maximumWidth);
            return;
        }

        const computedFontSize = Number.parseFloat(
            window.getComputedStyle(text).fontSize,
        );
        const currentFontSize =
            Number.isFinite(computedFontSize)
                ? computedFontSize
                : 21;
        const fittedFontSize = Math.max(
            TopologyCanvas.DEVICE_LABEL_MIN_FONT_SIZE,
            currentFontSize
                * maximumWidth
                / measuredWidth,
        );

        text.style.fontSize = `${fittedFontSize}px`;

        try {
            measuredWidth = text.getComputedTextLength();
        } catch {
            return;
        }

        if (measuredWidth <= maximumWidth) {
            return;
        }

        const characters = Array.from(fullLabel);
        let lowerBound = 0;
        let upperBound = characters.length;

        while (lowerBound < upperBound) {
            const midpoint = Math.ceil(
                (lowerBound + upperBound) / 2,
            );

            text.textContent = [
                ...characters.slice(0, midpoint),
                "…",
            ].join("");

            if (
                text.getComputedTextLength()
                <= maximumWidth
            ) {
                lowerBound = midpoint;
            } else {
                upperBound = midpoint - 1;
            }
        }

        text.textContent = [
            ...characters.slice(0, lowerBound),
            "…",
        ].join("");
    }

    /**
     * Break a radio client name on two lines before truncating it.
     */
    wrapDeviceLabel(text, fullLabel, maximumWidth) {
        const words = fullLabel.split(/(?<=[\s-])/);
        const fits = (value) => {
            text.textContent = value;

            return text.getComputedTextLength() <= maximumWidth;
        };
        let first = words.shift() ?? "";

        while (words.length > 0 && fits((first + words[0]).trim())) {
            first += words.shift();
        }

        let second = words.join("").trim();

        if (second && !fits(second)) {
            const characters = Array.from(second);

            do {
                characters.pop();
            } while (
                characters.length > 0
                && !fits(`${characters.join("")}…`)
            );

            second = `${characters.join("")}…`;
        }

        const baseline = Number(text.getAttribute("y"));
        const lines = [first.trim(), second].filter(Boolean);

        text.textContent = "";
        lines.forEach((line, index) => {
            const span = this.createSvgElement("tspan");

            span.setAttribute("x", text.getAttribute("x"));
            span.setAttribute(
                "y",
                lines.length === 1
                    ? baseline
                    : baseline - 8 + index * 16,
            );
            span.textContent = line;
            text.append(span);
        });
    }

    deviceRole(device) {
        if (!device.metadata?.role) {
            return null;
        }

        return this.formatMetadataLabel(
            device.metadata.role,
        );
    }

    deviceTechnicalDetail(device) {
        if (device.address) {
            return device.address;
        }

        if (device.metadata?.model) {
            return device.metadata.model;
        }

        if (device.node_id) {
            return device.node_id;
        }

        return null;
    }

    deviceStatus(device) {
        if (!device) {
            return "unknown";
        }

        const status =
            this.deviceHealth[device.device_id]
            ?? "unknown";

        return this.normalizeHealthStatus(status);
    }

    normalizeHealthStatus(status) {
        const normalized = String(
            status ?? "unknown",
        ).toLowerCase();

        const aliases = {
            unavailable: "unhealthy",
            stale: "degraded",
        };
        const visualStatus = aliases[normalized]
            ?? normalized;

        const supportedStatuses = new Set([
            "healthy",
            "degraded",
            "unhealthy",
            "unknown",
        ]);

        return supportedStatuses.has(visualStatus)
            ? visualStatus
            : "unknown";
    }

    formatHealthStatus(status) {
        const labels = {
            healthy: "Sain",
            degraded: "Dégradé",
            unhealthy: "Indisponible",
            unknown: "Inconnu",
        };

        return labels[
            this.normalizeHealthStatus(status)
        ];
    }

    /**
     * Round status badge pinned on the top-right corner of an icon tile.
     */
    createIconNodeHealthBadge(status, geometry) {
        const normalized =
            this.normalizeHealthStatus(status);
        const group = this.createSvgElement("g");
        const background = this.createSvgElement("circle");
        const label = this.createSvgElement("text");

        group.classList.add(
            "topology-device__health",
            `topology-device__health--${normalized}`,
        );
        group.setAttribute(
            "transform",
            `translate(${geometry.badgeX} ${geometry.badgeY})`,
        );

        background.classList.add(
            "topology-device__health-background",
        );
        background.setAttribute("r", 9);

        label.classList.add("topology-device__health-label");
        label.setAttribute("text-anchor", "middle");
        label.setAttribute("y", 0.5);
        label.textContent = this.healthShortLabel(
            normalized,
            true,
        );

        group.append(background, label);

        return group;
    }

    createHealthIndicator(
        status,
        compact = false,
        geometry = null,
    ) {
        if (geometry) {
            return this.createIconNodeHealthBadge(
                status,
                geometry,
            );
        }

        const normalized =
            this.normalizeHealthStatus(status);

        const group = this.createSvgElement("g");

        group.classList.add(
            "topology-device__health",
            `topology-device__health--${normalized}`,
        );
        group.setAttribute(
            "transform",
            compact
                ? "translate(54 34)"
                : "translate(151 104)",
        );

        const background = this.createSvgElement(
            "rect",
        );

        background.classList.add(
            "topology-device__health-background",
        );
        background.setAttribute("x", 0);
        background.setAttribute("y", -15);
        background.setAttribute("width", compact ? 43 : 58);
        background.setAttribute("height", 25);
        background.setAttribute("rx", 12.5);

        const indicator = this.createSvgElement(
            "circle",
        );

        indicator.classList.add(
            "topology-device__health-indicator",
        );
        indicator.setAttribute("cx", 12);
        indicator.setAttribute("cy", -2);
        indicator.setAttribute("r", 4);

        const label = this.createSvgElement("text");

        label.classList.add(
            "topology-device__health-label",
        );
        label.setAttribute("x", compact ? 21 : 22);
        label.setAttribute("y", -1);
        label.textContent = this.healthShortLabel(
            normalized,
            compact,
        );

        group.append(
            background,
            indicator,
            label,
        );

        return group;
    }

    healthShortLabel(status, compact = false) {
        if (compact) {
            const compactLabels = {
                healthy: "✓",
                degraded: "!",
                unhealthy: "×",
                unknown: "?",
            };

            return compactLabels[status] ?? "?";
        }

        const labels = {
            healthy: "OK",
            degraded: "WARN",
            unhealthy: "DOWN",
            unknown: "N/A",
        };

        return labels[status] ?? "N/A";
    }

    createDeviceIcon(kind, compact = false, geometry = null) {
        const foreignObject = this.createSvgElement(
            "foreignObject",
        );
        const icon = document.createElement("span");
        const iconPath = this.deviceIconPath(kind);
        const size = geometry ? geometry.iconSize : 30;

        foreignObject.classList.add(
            "topology-device__icon",
        );
        foreignObject.setAttribute(
            "x",
            geometry ? geometry.centerX - size / 2 : (compact ? 15 : 27),
        );
        foreignObject.setAttribute(
            "y",
            geometry ? geometry.centerY - size / 2 : (compact ? 19 : 33),
        );
        foreignObject.setAttribute("width", size);
        foreignObject.setAttribute("height", size);
        icon.style.setProperty("--topology-icon-size", `${size}px`);
        foreignObject.setAttribute(
            "aria-hidden",
            "true",
        );

        icon.classList.add(
            "topology-device__official-icon",
        );
        icon.style.setProperty(
            "--topology-device-icon",
            `url("${iconPath}")`,
        );

        foreignObject.append(icon);

        return foreignObject;
    }

    deviceIconPath(kind) {
        const iconPaths = {
            internet:
                "/ui/assets/icons/network/globe-2.svg",
            router:
                "/ui/assets/icons/network/router.svg",
            switch:
                "/ui/assets/icons/infrastructure/network.svg",
            access_point:
                "/ui/assets/icons/network/wifi.svg",
            server:
                "/ui/assets/icons/infrastructure/server.svg",
            raspberry_pi:
                "/ui/assets/icons/hardware/cpu.svg",
            home_assistant:
                "/ui/assets/icons/hardware/house.svg",
            camera:
                "/ui/assets/icons/hardware/camera.svg",
            smart_device:
                "/ui/assets/icons/hardware/plug-zap.svg",
            zwave_module:
                "/ui/assets/icons/protocols/zwave.svg",
            solar:
                "/ui/assets/icons/hardware/battery-charging.svg",
            computer:
                "/ui/assets/icons/containers-cloud/monitor-cog.svg",
            storage:
                "/ui/assets/icons/hardware/hard-drive.svg",
            other:
                "/ui/assets/icons/infrastructure/boxes.svg",
        };
        const normalizedKind = String(
            kind ?? "other",
        ).toLowerCase();

        return iconPaths[normalizedKind]
            ?? iconPaths.other;
    }
}
