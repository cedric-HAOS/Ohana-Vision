/** Tool panel of the topology map: radio groups, search and problem navigation. */

class TopologyCanvasTools {
    createToolsPanel() {
        const panel = document.createElement("aside");
        const controls = this.findTopologyControls();
        const radioControls =
            this.createRadioGroupControls();
        const header = document.createElement("div");
        const toggle = document.createElement("button");
        const help = document.createElement("div");

        panel.className = "topology-tools-panel";
        panel.setAttribute(
            "aria-label",
            "Outils et aide à la lecture de la topologie",
        );

        if (this.toolsPanelCollapsed) {
            panel.classList.add("topology-tools-panel--collapsed");
        }

        header.className = "topology-tools-panel__header";

        if (controls) {
            header.append(controls);
        }

        if (radioControls) {
            header.append(radioControls);
        }

        header.append(this.createFinderControls());

        toggle.className = "topology-tools-panel__toggle";
        toggle.type = "button";
        toggle.setAttribute(
            "aria-label",
            this.toolsPanelCollapsed
                ? "Afficher l’aide à la lecture"
                : "Masquer l’aide à la lecture",
        );
        toggle.setAttribute(
            "aria-expanded",
            String(!this.toolsPanelCollapsed),
        );
        toggle.innerHTML = `
            <span aria-hidden="true">⌄</span>
        `;
        toggle.addEventListener("click", () => {
            this.toggleToolsPanel(panel, toggle);
        });
        header.append(toggle);

        help.className = "topology-tools-panel__help";
        help.innerHTML = `
            <strong class="topology-tools-panel__title">
                Aide à la lecture
            </strong>
            <div class="topology-tools-panel__sections">
                <section class="topology-tools-panel__section">
                    <span class="topology-tools-panel__heading">
                        Type de liaison
                    </span>
                    <ul class="topology-tools-panel__list">
                        <li>
                            <span class="topology-tools-panel__line topology-tools-panel__line--fiber"></span>
                            Fibre
                        </li>
                        <li>
                            <span class="topology-tools-panel__line topology-tools-panel__line--wifi"></span>
                            Wi-Fi
                        </li>
                        <li>
                            <span class="topology-tools-panel__line topology-tools-panel__line--zwave"></span>
                            Z-Wave
                        </li>
                        <li>
                            <span class="topology-tools-panel__line topology-tools-panel__line--ethernet"></span>
                            <span class="topology-tools-panel__ethernet-icon" aria-hidden="true"></span>
                            Ethernet
                        </li>
                    </ul>
                    <div class="topology-tools-panel__ethernet-speeds">
                        <span class="topology-tools-panel__speed-heading">
                            Débit · Ethernet uniquement
                        </span>
                        <span class="topology-tools-panel__speed-caption">
                            Couleur + animation = capacité
                        </span>
                        <div class="topology-tools-panel__speed-list">
                            <span class="topology-tools-panel__speed topology-tools-panel__speed--100m">100M</span>
                            <span class="topology-tools-panel__speed topology-tools-panel__speed--1g">1G</span>
                            <span class="topology-tools-panel__speed topology-tools-panel__speed--2-5g">2,5G</span>
                            <span class="topology-tools-panel__speed topology-tools-panel__speed--10g">10G</span>
                        </div>
                        <span class="topology-tools-panel__cadence-caption">
                            Cadence croissante selon le débit
                        </span>
                        <div class="topology-tools-panel__cadences" aria-hidden="true">
                            <span>
                                <i class="topology-tools-panel__cadence topology-tools-panel__cadence--slow"></i>
                                Lente
                            </span>
                            <span>
                                <i class="topology-tools-panel__cadence topology-tools-panel__cadence--medium"></i>
                                Moyenne
                            </span>
                            <span>
                                <i class="topology-tools-panel__cadence topology-tools-panel__cadence--fast"></i>
                                Rapide
                            </span>
                        </div>
                    </div>
                </section>
                <section class="topology-tools-panel__section">
                    <span class="topology-tools-panel__heading">
                        États
                    </span>
                    <ul class="topology-tools-panel__list">
                        <li><span class="topology-tools-panel__state topology-tools-panel__state--healthy"></span>Sain</li>
                        <li><span class="topology-tools-panel__state topology-tools-panel__state--degraded"></span>Dégradé</li>
                        <li><span class="topology-tools-panel__state topology-tools-panel__state--unhealthy"></span>Critique</li>
                        <li><span class="topology-tools-panel__state topology-tools-panel__state--unknown"></span>Inconnu</li>
                    </ul>
                    <span class="topology-tools-panel__heading topology-tools-panel__heading--secondary">
                        Présence réseau
                    </span>
                    <ul class="topology-tools-panel__list">
                        <li><span class="topology-tools-panel__presence topology-tools-panel__presence--present"></span>Présent</li>
                        <li><span class="topology-tools-panel__presence topology-tools-panel__presence--absent"></span>Absent</li>
                        <li><span class="topology-tools-panel__presence topology-tools-panel__presence--unknown"></span>Inconnu</li>
                    </ul>
                </section>
            </div>
        `;

        panel.append(header, help);

        return panel;
    }

    createRadioGroupControls() {
        const groupKinds = [
            {
                kind: "wifi",
                label: "Wi-Fi",
            },
            {
                kind: "zwave",
                label: "Z-Wave",
            },
        ];
        const availableKinds = groupKinds.filter(
            ({kind}) => this.radioDeviceCount(kind) > 0,
        );

        if (availableKinds.length === 0) {
            return null;
        }

        const controls = document.createElement("div");

        controls.className =
            "topology-radio-controls";
        controls.setAttribute(
            "aria-label",
            "Groupes radio de la carte",
        );

        for (const {kind, label} of availableKinds) {
            const count = this.radioDeviceCount(kind);
            const collapsed =
                this.collapsedRadioGroups[kind];
            const button = document.createElement("button");

            button.className = [
                "topology-radio-control",
                `topology-radio-control--${kind}`,
                collapsed
                    ? "topology-radio-control--collapsed"
                    : "",
            ].filter(Boolean).join(" ");
            button.type = "button";
            button.setAttribute(
                "aria-pressed",
                String(collapsed),
            );
            button.setAttribute(
                "aria-label",
                collapsed
                    ? `Déplier le groupe ${label}`
                    : `Replier le groupe ${label}`,
            );
            button.innerHTML = `
                <span class="topology-radio-control__icon" aria-hidden="true"></span>
                <span class="topology-radio-control__label">
                    ${this.escapeHtml(label)}
                </span>
                <span class="topology-radio-control__count">
                    ${count}
                </span>
            `;
            button.addEventListener("click", () => {
                this.toggleRadioGroup(kind);
            });
            controls.append(button);
        }

        return controls;
    }

    /**
     * Search box, "problems only" filter and "go to problem" button.
     */
    createFinderControls() {
        const finder = document.createElement("div");
        const search = document.createElement("input");
        const filter = document.createElement("button");
        const problem = document.createElement("button");

        finder.className = "topology-finder";

        search.className = "topology-finder__search";
        search.type = "search";
        search.placeholder = "Rechercher un équipement";
        search.autocomplete = "off";
        search.value = this.searchQuery;
        search.setAttribute(
            "aria-label",
            "Rechercher un équipement sur la carte",
        );
        search.addEventListener("input", () => {
            this.searchQuery = search.value;
            this.applyFilters();
        });
        search.addEventListener("keydown", (event) => {
            if (event.key !== "Enter") {
                return;
            }

            event.preventDefault();

            const [first] = this.matchingDeviceIds();

            if (first) {
                this.selectDevice(first);
                this.centerOnDevice(first);
            }
        });

        filter.className = "topology-finder__button";
        filter.type = "button";
        filter.textContent = "Dégradés seulement";
        filter.setAttribute(
            "aria-pressed",
            String(this.onlyProblems),
        );
        filter.classList.toggle(
            "topology-finder__button--active",
            this.onlyProblems,
        );
        filter.addEventListener("click", () => {
            this.onlyProblems = !this.onlyProblems;
            filter.setAttribute(
                "aria-pressed",
                String(this.onlyProblems),
            );
            filter.classList.toggle(
                "topology-finder__button--active",
                this.onlyProblems,
            );
            this.applyFilters();
        });

        problem.className =
            "topology-finder__button topology-finder__button--problem";
        problem.type = "button";
        problem.addEventListener("click", () => {
            this.goToNextProblem();
        });
        this.problemButton = problem;
        this.updateProblemButton();

        finder.append(search, filter, problem);

        return finder;
    }

    deviceProblemRank(device) {
        const health = this.deviceStatus(device);

        if (health === "unhealthy") {
            return 0;
        }

        if (health === "degraded") {
            return 1;
        }

        if (this.devicePresenceStatus(device) === "absent") {
            return 2;
        }

        return null;
    }

    problemDeviceIds() {
        return (this.topology?.devices ?? [])
            .map((device) => ({
                deviceId: device.device_id,
                rank: this.deviceProblemRank(device),
            }))
            .filter(({rank}) => rank !== null)
            .sort((first, second) => first.rank - second.rank)
            .map(({deviceId}) => deviceId);
    }

    matchingDeviceIds() {
        const query = this.searchQuery
            .trim()
            .toLocaleLowerCase("fr");

        return (this.topology?.devices ?? [])
            .filter((device) => {
                if (this.isDeviceHidden(device)) {
                    return false;
                }

                if (!query) {
                    return true;
                }

                return [
                    device.label,
                    device.device_id,
                    device.address,
                    device.node_id,
                    this.formatKind(device.kind),
                ].some((value) => (
                    String(value ?? "")
                        .toLocaleLowerCase("fr")
                        .includes(query)
                ));
            })
            .map((device) => device.device_id);
    }

    /**
     * Dim every device and link that the search or the problem filter
     * leaves out.
     */
    applyFilters() {
        if (!this.svg || !this.topology) {
            this.updateProblemButton();
            return;
        }

        const active = Boolean(
            this.searchQuery.trim() || this.onlyProblems,
        );
        const matches = new Set(this.matchingDeviceIds());
        const problems = new Set(this.problemDeviceIds());
        const kept = new Set(
            [...matches].filter((deviceId) => (
                !this.onlyProblems || problems.has(deviceId)
            )),
        );

        this.svg.classList.toggle(
            "topology-canvas--filtering",
            active,
        );

        for (const group of this.svg.querySelectorAll(
            ".topology-device",
        )) {
            group.classList.toggle(
                "topology-device--filtered-out",
                active && !kept.has(group.dataset.deviceId),
            );
        }

        for (const group of this.svg.querySelectorAll(
            ".topology-link",
        )) {
            group.classList.toggle(
                "topology-link--filtered-out",
                active
                    && !(
                        kept.has(group.dataset.sourceDeviceId)
                        && kept.has(group.dataset.targetDeviceId)
                    ),
            );
        }

        this.updateProblemButton();
    }

    updateProblemButton() {
        if (!this.problemButton) {
            return;
        }

        const count = this.problemDeviceIds().length;

        this.problemButton.disabled = count === 0;
        this.problemButton.textContent = count === 0
            ? "Aucune anomalie"
            : `${count} anomalie${count > 1 ? "s" : ""} · Aller au problème`;
        this.problemButton.classList.toggle(
            "topology-finder__button--alert",
            count > 0,
        );
    }

    goToNextProblem() {
        const problems = this.problemDeviceIds().filter(
            (deviceId) => !this.isDeviceHidden(deviceId),
        );

        if (problems.length === 0) {
            return;
        }

        this.problemCursor =
            (this.problemCursor + 1) % problems.length;

        const deviceId = problems[this.problemCursor];

        this.selectDevice(deviceId);
        this.centerOnDevice(deviceId);
    }

    /**
     * Pan to a device, zooming in when the map is too small to read.
     */
    centerOnDevice(deviceId, minimumScale = 0.9) {
        const position = this.positions?.[deviceId];

        if (!position || !this.svg || !this.viewBox) {
            return;
        }

        const bounds = this.svg.getBoundingClientRect();

        if (bounds.width <= 0 || bounds.height <= 0) {
            return;
        }

        const scale = Math.max(
            this.currentScale(),
            minimumScale,
        );
        const width = bounds.width / scale;
        const height = bounds.height / scale;

        this.viewBox = {
            x: position.x - width / 2,
            y: position.y - height / 2,
            width,
            height,
        };
        this.applyViewBox();
    }

    toggleRadioGroup(kind) {
        this.collapsedRadioGroups[kind] =
            !this.collapsedRadioGroups[kind];

        if (
            this.selectedDeviceId
            && this.isDeviceHidden(
                this.selectedDeviceId,
            )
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

    findTopologyControls() {
        return (
            this.container
                .closest(".topology-workspace")
                ?.querySelector(".topology-controls")
            ?? document.querySelector(".topology-controls")
        );
    }

    toggleToolsPanel(panel, toggle) {
        this.toolsPanelCollapsed = !this.toolsPanelCollapsed;
        panel.classList.toggle(
            "topology-tools-panel--collapsed",
            this.toolsPanelCollapsed,
        );
        toggle.setAttribute(
            "aria-expanded",
            String(!this.toolsPanelCollapsed),
        );
        toggle.setAttribute(
            "aria-label",
            this.toolsPanelCollapsed
                ? "Afficher l’aide à la lecture"
                : "Masquer l’aide à la lecture",
        );
    }
}
