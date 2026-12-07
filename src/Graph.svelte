<script lang="ts">
    import {onMount} from "svelte"

    import {Repository} from "./repository.ts"
    import {Graph} from "./graph.ts"
    import {createEventDispatcher} from "svelte"
    import {t} from "svelte-i18n-lingui"
    import {zoom} from "./zoom.ts"
    const dispatch = createEventDispatcher()

    export let repo: Repository | null = null

    let graphDiv: HTMLDivElement

    let graph: Graph

    let showTreesAndBlobs = false
    let showIndexAndWD = false

    function createGraphIfPossible() {
        if (!graph && repo) {
            graph = new Graph(repo, graphDiv)
            graph.update()
            graph.onClickNode = function (id) {
                dispatch("clickNode", id)
            }
        }
    }

    $: if (repo && graphDiv) {
        createGraphIfPossible()
    }

    $: if (graph) {
        if (showIndexAndWD) {
            showTreesAndBlobs = true
        }

        graph.options.showTreesAndBlobs = showTreesAndBlobs
        graph.options.showIndexAndWD = showIndexAndWD
        update()
    }

    export const setRepo = (newRepo: Repository) => {
        repo = newRepo
        graph = new Graph(repo, graphDiv)
        update()
    }

    // The shapes grow with the interface.
    $: ($zoom, graph?.fitView())

    export const update = () => {
        if (graph) {
            graph.update()
        }
    }

    onMount(() => {
        createGraphIfPossible()
        // Fit the graph again when the panel changes its size.
        let observer = new ResizeObserver(() => graph?.fitView())
        observer.observe(graphDiv)
        return () => observer.disconnect()
    })
</script>

<div id="graph" bind:this={graphDiv}>
    <div id="options">
        <label>
            <input type="checkbox" bind:checked={showTreesAndBlobs} />
            {$t`Trees & blobs`}
        </label>
        {#if repo && !repo.bare}
            <label>
                <input type="checkbox" bind:checked={showIndexAndWD} />
                {$t`Index & working directory`}
            </label>
        {/if}
    </div>
</div>

<style>
    #graph {
        position: relative;
        overflow: hidden;
        display: flex;
        flex: 1;
    }
    :global(#graph svg) {
        flex: 1;
        height: 100%;
        width: 100%;
        font-family: var(--code-font);
    }
    :global(#graph svg .shape) {
        filter: drop-shadow(0 1px 1.5px rgba(15, 23, 42, 0.25));
        transition: stroke-width 0.1s;
    }
    :global(#graph svg g:hover > .shape) {
        stroke-width: 3px !important;
    }
    :global(#graph svg .label) {
        font-weight: 600;
        pointer-events: none;
    }
    :global(#graph svg .link-label) {
        font-size: 13px;
        fill: var(--muted);
    }
    :global(#graph .tooltip-text) {
        margin: 0;
        color: var(--text);
        white-space: pre;
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: 8px;
        box-shadow: var(--shadow);
        padding: 0.4em 0.6em;
        font-family: var(--code-font);
        font-size: 12px;
        display: inline-block;
    }
    #options {
        position: absolute;
        right: 1em;
        top: 1em;
        padding: 0.6em 0.9em;
        border-radius: 10px;
        background: var(--surface);
        border: 1px solid var(--border);
        box-shadow: var(--shadow-sm);
        color: var(--text);
        font-size: 0.85em;
    }
    #options label {
        display: flex;
        gap: 0.4em;
        align-items: center;
        cursor: pointer;
        line-height: 1.8;
    }
    #options input {
        accent-color: var(--accent);
    }
</style>
