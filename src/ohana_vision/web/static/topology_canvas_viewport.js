/** Viewport of the topology map: zoom, pan, pinch and content framing. */

class TopologyCanvasViewport extends TopologyCanvasTools {
    initializeViewport(layout) {
        const bounds = this.schematic?.bounds;
        const initial = {
            x: 0,
            y: 0,
            width: bounds?.width || Number(layout.canvas_width),
            height: bounds?.height || Number(layout.canvas_height),
        };

        this.initialViewBox = {
            ...initial,
        };

        this.viewBox = {
            ...initial,
        };
    }

    applyViewBox() {
        if (!this.svg || !this.viewBox) {
            return;
        }

        const {
            x,
            y,
            width,
            height,
        } = this.viewBox;

        this.svg.setAttribute(
            "viewBox",
            `${x} ${y} ${width} ${height}`,
        );
        this.updateSemanticZoom();
    }

    /**
     * Current on-screen size of one SVG unit, in pixels.
     */
    currentScale() {
        if (!this.svg || !this.viewBox) {
            return 1;
        }

        const bounds = this.svg.getBoundingClientRect();

        if (bounds.width <= 0 || bounds.height <= 0) {
            return 1;
        }

        return Math.min(
            bounds.width / this.viewBox.width,
            bounds.height / this.viewBox.height,
        );
    }

    /**
     * Hide the labels of radio devices while they would be too small
     * to read. Icons, status badges and cluster badges stay visible.
     */
    updateSemanticZoom() {
        if (!this.svg) {
            return;
        }

        const far = this.currentScale()
            < TopologyCanvas.FAR_LABEL_SCALE;

        if (far !== this.farLabels) {
            this.farLabels = far;
        }

        this.svg.classList.toggle(
            "topology-canvas--far",
            far,
        );
    }

    contentBounds() {
        const bounds = this.schematic?.bounds;

        if (!this.layout || !bounds || bounds.width <= 0) {
            return null;
        }

        return {...bounds};
    }

    fitContentToViewport() {
        if (!this.svg) {
            return;
        }

        const content = this.contentBounds();

        if (!content) {
            return;
        }

        const bounds =
            this.svg.getBoundingClientRect();

        if (
            bounds.width <= 0
            || bounds.height <= 0
        ) {
            return;
        }

        const padding = 40;
        const viewportRatio =
            bounds.width / bounds.height;
        // The map starts below the floating tools panel.
        const panel = this.container.querySelector(
            ".topology-tools-panel",
        );
        const inset = panel
            ? panel.offsetTop + panel.offsetHeight
            : 0;
        let scale = Math.min(
            bounds.width / (content.width + padding * 2),
            Math.max(1, bounds.height - inset)
                / (content.height + padding * 2),
        );
        let width = bounds.width / scale;
        let height = bounds.height / scale;

        const mobileViewport = Boolean(
            window.matchMedia?.("(max-width: 620px)").matches,
        );
        const compactViewport = Boolean(
            window.matchMedia?.("(max-width: 1199px)").matches,
        );
        const compactMaximumWidth = mobileViewport
            ? 960
            : 1800;

        if (
            compactViewport
            && width > compactMaximumWidth
        ) {
            width = compactMaximumWidth;
            height = width / viewportRatio;
            scale = bounds.width / width;
        }

        const centerX =
            content.x + content.width / 2;
        const alignFromNetworkEntry =
            compactViewport
            && width < content.width + padding * 2;
        const reserved = inset / scale;
        const spare = height - reserved - content.height;

        this.viewBox = {
            x: alignFromNetworkEntry
                ? content.x - padding
                : centerX - width / 2,
            y: content.y - reserved - Math.max(padding, spare / 2),
            width,
            height,
        };

        this.initialViewBox = {
            ...this.viewBox,
        };

        this.applyViewBox();
    }

    resetView() {
        this.fitContentToViewport();
    }

    zoomIn() {
        this.zoomAtCenter(
            TopologyCanvas.ZOOM_STEP,
        );
    }

    zoomOut() {
        this.zoomAtCenter(
            1 / TopologyCanvas.ZOOM_STEP,
        );
    }

    zoomAtCenter(factor) {
        if (!this.viewBox) {
            return;
        }

        const centerX =
            this.viewBox.x + this.viewBox.width / 2;
        const centerY =
            this.viewBox.y + this.viewBox.height / 2;

        this.zoomAtPoint(
            factor,
            centerX,
            centerY,
        );
    }

    zoomAtPoint(factor, pointX, pointY) {
        if (!this.viewBox || !this.initialViewBox) {
            return;
        }

        const currentZoom =
            this.initialViewBox.width
            / this.viewBox.width;
        const requestedZoom =
            currentZoom * factor;
        const clampedZoom = Math.min(
            TopologyCanvas.MAX_ZOOM,
            Math.max(
                TopologyCanvas.MIN_ZOOM,
                requestedZoom,
            ),
        );

        if (clampedZoom === currentZoom) {
            return;
        }

        const newWidth =
            this.initialViewBox.width
            / clampedZoom;
        const newHeight =
            this.initialViewBox.height
            / clampedZoom;

        const relativeX =
            (pointX - this.viewBox.x)
            / this.viewBox.width;
        const relativeY =
            (pointY - this.viewBox.y)
            / this.viewBox.height;

        this.viewBox = {
            x: pointX - relativeX * newWidth,
            y: pointY - relativeY * newHeight,
            width: newWidth,
            height: newHeight,
        };

        this.applyViewBox();
    }

    clientPointToSvg(clientX, clientY) {
        if (!this.svg || !this.viewBox) {
            return {
                x: 0,
                y: 0,
            };
        }

        const bounds =
            this.svg.getBoundingClientRect();

        return {
            x:
                this.viewBox.x
                + (
                    (clientX - bounds.left)
                    / bounds.width
                )
                * this.viewBox.width,
            y:
                this.viewBox.y
                + (
                    (clientY - bounds.top)
                    / bounds.height
                )
                * this.viewBox.height,
        };
    }

    attachNavigationEvents(svg) {
        svg.addEventListener(
            "wheel",
            (event) => {
                this.handleWheel(event);
            },
            {
                passive: false,
            },
        );

        svg.addEventListener(
            "pointerdown",
            (event) => {
                this.handlePointerDown(event);
            },
        );

        svg.addEventListener(
            "pointermove",
            (event) => {
                this.handlePointerMove(event);
            },
        );

        svg.addEventListener(
            "pointerup",
            (event) => {
                this.handlePointerUp(event);
            },
        );

        svg.addEventListener(
            "pointercancel",
            (event) => {
                this.handlePointerUp(event);
            },
        );

        svg.addEventListener(
            "dblclick",
            (event) => {
                this.handleDoubleClick(event);
            },
        );
    }

    handleWheel(event) {
        event.preventDefault();

        const point = this.clientPointToSvg(
            event.clientX,
            event.clientY,
        );

        const factor =
            event.deltaY < 0
                ? TopologyCanvas.ZOOM_STEP
                : 1 / TopologyCanvas.ZOOM_STEP;

        this.zoomAtPoint(
            factor,
            point.x,
            point.y,
        );
    }

    handlePointerDown(event) {
        if (event.button !== 0) {
            return;
        }

        this.activePointers.set(
            event.pointerId,
            {
                x: event.clientX,
                y: event.clientY,
            },
        );

        this.svg.setPointerCapture(
            event.pointerId,
        );

        if (this.activePointers.size === 2) {
            this.dragging = false;
            this.dragStart = null;
            this.dragViewBoxStart = null;
            this.pinchDistance =
                this.currentPinchDistance();
            return;
        }

        if (event.target.closest(".topology-device")) {
            return;
        }

        this.dragging = true;
        this.dragStart = {
            x: event.clientX,
            y: event.clientY,
        };
        this.dragViewBoxStart = {
            ...this.viewBox,
        };
        this.svg.classList.add(
            "topology-canvas--dragging",
        );
    }

    handlePointerMove(event) {
        if (this.activePointers.has(event.pointerId)) {
            this.activePointers.set(
                event.pointerId,
                {
                    x: event.clientX,
                    y: event.clientY,
                },
            );
        }

        if (this.activePointers.size === 2) {
            this.handlePinchZoom();
            return;
        }

        if (
            !this.dragging
            || !this.dragStart
            || !this.dragViewBoxStart
        ) {
            return;
        }

        const bounds =
            this.svg.getBoundingClientRect();

        const deltaX =
            event.clientX - this.dragStart.x;
        const deltaY =
            event.clientY - this.dragStart.y;

        const svgDeltaX =
            deltaX
            * (
                this.dragViewBoxStart.width
                / bounds.width
            );
        const svgDeltaY =
            deltaY
            * (
                this.dragViewBoxStart.height
                / bounds.height
            );

        this.viewBox = {
            ...this.dragViewBoxStart,
            x: this.dragViewBoxStart.x - svgDeltaX,
            y: this.dragViewBoxStart.y - svgDeltaY,
        };

        this.applyViewBox();
    }

    handlePointerUp(event) {
        this.activePointers.delete(event.pointerId);
        this.pinchDistance = null;
        this.dragging = false;
        this.dragStart = null;
        this.dragViewBoxStart = null;

        if (
            this.svg.hasPointerCapture(
                event.pointerId,
            )
        ) {
            this.svg.releasePointerCapture(
                event.pointerId,
            );
        }

        this.svg.classList.remove(
            "topology-canvas--dragging",
        );
    }

    currentPinchDistance() {
        const pointers = [
            ...this.activePointers.values(),
        ];

        if (pointers.length !== 2) {
            return null;
        }

        return Math.hypot(
            pointers[1].x - pointers[0].x,
            pointers[1].y - pointers[0].y,
        );
    }

    handlePinchZoom() {
        const pointers = [
            ...this.activePointers.values(),
        ];
        const distance = this.currentPinchDistance();

        if (
            pointers.length !== 2
            || !distance
            || !this.pinchDistance
        ) {
            this.pinchDistance = distance;
            return;
        }

        const midpoint = this.clientPointToSvg(
            (pointers[0].x + pointers[1].x) / 2,
            (pointers[0].y + pointers[1].y) / 2,
        );
        const factor = distance / this.pinchDistance;

        this.zoomAtPoint(
            factor,
            midpoint.x,
            midpoint.y,
        );
        this.pinchDistance = distance;
    }

    handleDoubleClick(event) {
        if (
            event.target.closest(".topology-device")
        ) {
            return;
        }

        const point = this.clientPointToSvg(
            event.clientX,
            event.clientY,
        );

        this.zoomAtPoint(
            TopologyCanvas.ZOOM_STEP,
            point.x,
            point.y,
        );
    }
}
