<script lang="ts">
    import {t} from "svelte-i18n-lingui"

    // A bar between two areas, which can be dragged to resize one of them.
    // `size` is the size of that area in pixels, or null for its default
    // size. A double click goes back to the default.

    export let size: number | null
    // "column": a vertical bar that changes a width. "row": a horizontal bar
    // that changes a height.
    export let direction: "column" | "row" = "column"
    // 1 if the area grows when dragging right or down, -1 if it shrinks.
    export let sign = 1
    export let min = 100
    export let max = 2000
    // The current size of the area, for when the size is null.
    export let measure: () => number
    // Where the size is remembered.
    export let storageKey: string

    try {
        let saved = parseInt(localStorage.getItem(storageKey) ?? "")
        if (Number.isFinite(saved)) {
            size = Math.min(Math.max(saved, min), max)
        }
    } catch (_) {}

    let start = 0
    let startSize = 0
    let dragging = false

    function position(e: PointerEvent): number {
        return direction === "column" ? e.clientX : e.clientY
    }

    function down(e: PointerEvent) {
        dragging = true
        start = position(e)
        startSize = size ?? measure()
        ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
        e.preventDefault()
    }

    function move(e: PointerEvent) {
        if (dragging) {
            let newSize = startSize + sign * (position(e) - start)
            size = Math.round(Math.min(Math.max(newSize, min), max))
        }
    }

    function up() {
        if (dragging) {
            dragging = false
            save()
        }
    }

    function reset() {
        size = null
        save()
    }

    function save() {
        try {
            if (size === null) {
                localStorage.removeItem(storageKey)
            } else {
                localStorage.setItem(storageKey, String(size))
            }
        } catch (_) {}
    }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
    class="splitter {direction}"
    class:dragging
    title={$t`Drag to resize, double-click to reset`}
    on:pointerdown={down}
    on:pointermove={move}
    on:pointerup={up}
    on:pointercancel={up}
    on:dblclick={reset}
></div>

<style>
    .splitter {
        background: var(--border);
        position: relative;
        z-index: 5;
        touch-action: none;
    }
    .splitter.column {
        cursor: col-resize;
        width: 6px;
    }
    .splitter.row {
        cursor: row-resize;
        height: 6px;
    }
    /* A small grip in the middle. */
    .splitter::after {
        content: "";
        position: absolute;
        background: var(--muted);
        border-radius: 2px;
        opacity: 0.5;
    }
    .splitter.column::after {
        width: 2px;
        height: 32px;
        left: 2px;
        top: calc(50% - 16px);
    }
    .splitter.row::after {
        height: 2px;
        width: 32px;
        top: 2px;
        left: calc(50% - 16px);
    }
    .splitter:hover,
    .splitter.dragging {
        background: var(--accent);
    }
    .splitter:hover::after,
    .splitter.dragging::after {
        background: white;
        opacity: 1;
    }
</style>
