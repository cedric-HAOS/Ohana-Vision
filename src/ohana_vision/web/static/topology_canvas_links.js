/** Links of the topology map: routes, cables, ports, speeds and flow dots. */

class TopologyCanvasLinks extends TopologyCanvasViewport {
    renderLinks(svg, links, positions) {
        const layer = svg.querySelector(
            ".topology-canvas__links",
        );

        for (const [order, link] of links.entries()) {
            const sourcePosition =
                positions[link.source_device_id];
            const targetPosition =
                positions[link.target_device_id];

            if (!sourcePosition || !targetPosition) {
                continue;
            }

            const routedLink = {
                link,
                order,
                route: this.schematic.routes[link.link_id],
            };

            if (!routedLink.route) {
                continue;
            }

            layer.append(
                this.createLink(
                    routedLink.link,
                    routedLink.route,
                    this.linkHealth(routedLink.link),
                    routedLink.order,
                ),
            );
        }
    }

    linkCoordinates(route) {
        return {
            path: this.roundedLinkPath(
                this.simplifyLinkPoints(route.points),
            ),
        };
    }

    simplifyLinkPoints(points) {
        const simplified = [];

        for (const point of points) {
            const previous = simplified.at(-1);

            if (
                previous
                && previous.x === point.x
                && previous.y === point.y
            ) {
                continue;
            }

            simplified.push(point);

            while (simplified.length >= 3) {
                const first = simplified.at(-3);
                const middle = simplified.at(-2);
                const last = simplified.at(-1);
                const horizontal =
                    first.y === middle.y
                    && middle.y === last.y;
                const vertical =
                    first.x === middle.x
                    && middle.x === last.x;

                if (!horizontal && !vertical) {
                    break;
                }

                simplified.splice(-2, 1);
            }
        }

        return simplified;
    }

    roundedLinkPath(points) {
        if (points.length < 2) {
            return null;
        }

        const commands = [
            `M ${this.formatLinkPoint(points[0])}`,
        ];

        for (
            let index = 1;
            index < points.length - 1;
            index += 1
        ) {
            const previous = points[index - 1];
            const corner = points[index];
            const next = points[index + 1];
            const previousDistance = Math.hypot(
                corner.x - previous.x,
                corner.y - previous.y,
            );
            const nextDistance = Math.hypot(
                next.x - corner.x,
                next.y - corner.y,
            );
            const radius = Math.min(
                TopologyCanvas.ROUTE_CORNER_RADIUS,
                previousDistance / 2,
                nextDistance / 2,
            );

            if (radius === 0) {
                continue;
            }

            const before = {
                x:
                    corner.x
                    + (
                        previous.x - corner.x
                    ) * radius / previousDistance,
                y:
                    corner.y
                    + (
                        previous.y - corner.y
                    ) * radius / previousDistance,
            };
            const after = {
                x:
                    corner.x
                    + (
                        next.x - corner.x
                    ) * radius / nextDistance,
                y:
                    corner.y
                    + (
                        next.y - corner.y
                    ) * radius / nextDistance,
            };

            commands.push(
                `L ${this.formatLinkPoint(before)}`,
                `Q ${this.formatLinkPoint(corner)} `
                    + this.formatLinkPoint(after),
            );
        }

        commands.push(
            `L ${this.formatLinkPoint(points.at(-1))}`,
        );

        return commands.join(" ");
    }

    formatLinkPoint(point) {
        return [
            Math.round(point.x * 100) / 100,
            Math.round(point.y * 100) / 100,
        ].join(" ");
    }

    createLink(link, route, health, order = 0) {
        const group = this.createSvgElement("g");
        const normalizedKind = this.normalizeClassName(
            link.kind,
        );
        const normalizedVisualKind =
            this.normalizeClassName(
                this.linkVisualKind(link),
            );
        const normalizedHealth =
            this.normalizeHealthStatus(health);
        const normalizedDirection =
            this.normalizeClassName(link.direction);

        group.classList.add(
            "topology-link",
            `topology-link--${normalizedKind}`,
            `topology-link--visual-${normalizedVisualKind}`,
            `topology-link--direction-${normalizedDirection}`,
            `topology-link--health-${normalizedHealth}`,
            this.linkUsesFlowOverlay(normalizedVisualKind)
                ? "topology-link--flow-overlay"
                : "topology-link--flow-dashed",
        );
        group.dataset.linkId = link.link_id;
        group.dataset.sourceDeviceId =
            link.source_device_id;
        group.dataset.targetDeviceId =
            link.target_device_id;
        group.dataset.visualKind =
            normalizedVisualKind;

        const bandwidth = Number(
            link.bandwidth_mbps,
        );

        if (Number.isFinite(bandwidth)) {
            group.dataset.bandwidthMbps =
                String(bandwidth);
        }

        group.style.setProperty(
            "--topology-order",
            order,
        );

        if (route.comb) {
            group.classList.add("topology-link--comb");
        }

        const coordinates = this.linkCoordinates(route);

        const glow = this.createSvgElement("path");

        glow.classList.add("topology-link__glow");
        glow.setAttribute("d", coordinates.path);

        const path = this.createSvgElement("path");

        path.classList.add("topology-link__path");
        path.setAttribute("d", coordinates.path);
        path.setAttribute(
            "id",
            `topology-link-path-${order}-${
                String(link.link_id).replace(/[^a-zA-Z0-9_-]/g, "-")
            }`,
        );
        this.applyLinkDirection(path, link.direction);

        const flow = this.createSvgElement("path");

        flow.classList.add("topology-link__flow");
        flow.setAttribute("d", coordinates.path);

        group.append(
            glow,
            path,
            flow,
        );


        for (const port of route.ports) {
            group.append(...this.createPort(port));
        }

        if (route.speed) {
            group.append(this.createSpeed(route.speed));
        }

        return group;
    }

    /** A socket on a chassis, with its number when it is declared. */
    createPort({x, y, number}) {
        const socket = this.createSvgElement("rect");

        socket.classList.add("topology-link__port");
        socket.setAttribute("x", x - 14);
        socket.setAttribute("y", y - 11);
        socket.setAttribute("width", 28);
        socket.setAttribute("height", 22);
        socket.setAttribute("rx", 4);

        if (!number) {
            const contact = this.createSvgElement("rect");

            contact.classList.add("topology-link__port-contact");
            contact.setAttribute("x", x - 7);
            contact.setAttribute("y", y - 4);
            contact.setAttribute("width", 14);
            contact.setAttribute("height", 8);
            contact.setAttribute("rx", 1);

            return [socket, contact];
        }

        const text = this.createSvgElement("text");

        text.classList.add("topology-link__port-number");
        text.setAttribute("x", x);
        text.setAttribute("y", y);
        text.setAttribute("text-anchor", "middle");
        text.textContent = number;

        return [socket, text];
    }

    createSpeed({x, y, text}) {
        const speed = this.createSvgElement("text");

        speed.classList.add("topology-link__speed");
        speed.setAttribute("x", x);
        speed.setAttribute("y", y);
        speed.textContent = text;

        return speed;
    }

    /** Heading of each radio grid. */
    renderGroupLabels(svg) {
        const layer = svg.querySelector(
            ".topology-canvas__devices",
        );

        for (const group of this.schematic.groups) {
            const text = this.createSvgElement("text");
            const hub = this.deviceIndex.get(group.hubId);
            const noun = group.count > 1 ? "appareils" : "appareil";

            text.classList.add(
                "topology-group-label",
                `topology-group-label--${group.kind}`,
            );
            text.setAttribute("x", group.x);
            text.setAttribute("y", group.y);
            text.textContent =
                `${hub?.label ?? group.hubId} · ${group.count} ${noun}`;
            layer.append(text);
        }
    }


    /**
     * Send dots along every wired link.
     *
     * The dots stay a capacity signal, never measured traffic: their
     * speed comes from the same `--flow-duration` token as the legacy
     * dashed flow (one lap of 300 units), so a 10 Gb link runs faster
     * than a 1 Gb one. Bidirectional links send dots both ways.
     */
    syncFlowDots() {
        if (!this.svg) {
            return;
        }

        const reduceMotion = Boolean(
            window.matchMedia?.(
                "(prefers-reduced-motion: reduce)",
            ).matches,
        );

        for (const group of this.svg.querySelectorAll(
            ".topology-link--flow-overlay",
        )) {
            for (const dot of group.querySelectorAll(
                ".topology-link__dot",
            )) {
                dot.remove();
            }

            group.classList.remove("topology-link--dots");

            const path = group.querySelector(
                ".topology-link__path",
            );

            if (
                reduceMotion
                || !path?.id
                || typeof path.getTotalLength !== "function"
            ) {
                continue;
            }

            let length;

            try {
                length = path.getTotalLength();
            } catch {
                continue;
            }

            if (!(length > 0)) {
                continue;
            }

            const lap = Number.parseFloat(
                window.getComputedStyle(group)
                    .getPropertyValue("--flow-duration"),
            ) || 3.2;
            const duration = Math.min(
                16,
                Math.max(1.2, length * lap / 300),
            );
            const count = Math.max(
                1,
                Math.min(6, Math.round(length / 110)),
            );
            const bidirectional = group.classList.contains(
                "topology-link--direction-bidirectional",
            );

            for (let index = 0; index < count; index += 1) {
                const dot = this.createSvgElement("circle");
                const motion = this.createSvgElement(
                    "animateMotion",
                );
                const reference = this.createSvgElement("mpath");
                const backwards = bidirectional && index % 2 === 1;

                dot.classList.add("topology-link__dot");
                dot.setAttribute("r", 5.5);

                motion.setAttribute("dur", `${duration}s`);
                motion.setAttribute(
                    "begin",
                    `${-(index * duration / count)}s`,
                );
                motion.setAttribute("repeatCount", "indefinite");

                if (backwards) {
                    motion.setAttribute("keyPoints", "1;0");
                    motion.setAttribute("keyTimes", "0;1");
                    motion.setAttribute("calcMode", "linear");
                }

                reference.setAttribute("href", `#${path.id}`);
                motion.append(reference);
                dot.append(motion);
                group.insertBefore(
                    dot,
                    group.querySelector(".topology-link__port"),
                );
            }

            group.classList.add("topology-link--dots");
        }
    }

    linkUsesFlowOverlay(visualKind) {
        return !new Set([
            "wifi",
            "wireguard",
            "zigbee",
            "zwave",
            "mqtt",
            "logical",
            "usb",
            "serial",
            "other",
        ]).has(visualKind);
    }

    linkVisualKind(link) {
        if (
            link.metadata?.role === "internet_uplink"
            || link.metadata?.medium === "fiber"
        ) {
            return "fiber";
        }

        if (link.kind === "ethernet") {
            const bandwidth = Number(
                link.bandwidth_mbps ?? 0,
            );

            if (bandwidth >= 10000) {
                return "ethernet-10g";
            }

            if (bandwidth >= 2500) {
                return "ethernet-2-5g";
            }

            if (bandwidth >= 1000) {
                return "ethernet-1g";
            }

            if (bandwidth >= 100) {
                return "ethernet-100m";
            }
        }

        return link.kind ?? "other";
    }


    applyLinkDirection(path, direction) {
        if (direction === "source_to_target") {
            path.setAttribute(
                "marker-end",
                "url(#topology-arrow-end)",
            );
            return;
        }

        // Bidirectional links intentionally have no arrow.
        // Their two-way nature is the topology default and
        // adding markers would overload the physical view.
    }

    linkHealth(link) {
        const sourceDevice = this.deviceIndex.get(
            link.source_device_id,
        );
        const targetDevice = this.deviceIndex.get(
            link.target_device_id,
        );

        const sourceStatus = this.deviceStatus(
            sourceDevice,
        );
        const targetStatus = this.deviceStatus(
            targetDevice,
        );

        const statuses = [
            sourceStatus,
            targetStatus,
        ];

        if (statuses.includes("unhealthy")) {
            return "unhealthy";
        }

        if (statuses.includes("degraded")) {
            return "degraded";
        }

        if (
            statuses.every(
                (status) => status === "healthy",
            )
        ) {
            return "healthy";
        }

        return "unknown";
    }
}
