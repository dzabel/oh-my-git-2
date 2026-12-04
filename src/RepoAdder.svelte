<script lang="ts">
    import {createEventDispatcher} from "svelte"
    // when add, emit addRepo event
    const dispatch = createEventDispatcher()

    let path = ""
    let bare = false
    let init = true

    function add() {
        let goodPath = path.trim()
        if (goodPath === "") {
            // random string, 4 symbols
            goodPath = Math.random().toString(36).substring(2, 6)
        }
        dispatch("addRepo", {path: `/tmp/${goodPath}`, bare, init})
        path = ""
    }

    function keydown(event: KeyboardEvent) {
        if (event.key === "Enter") {
            add()
        }
    }
</script>

<div id="wrapper">
    /tmp/<input
        type="text"
        bind:value={path}
        placeholder="name (optional)"
        on:keydown={keydown}
    />
    <input type="checkbox" bind:checked={bare} />bare?
    <input type="checkbox" bind:checked={init} />initialize?
    <button on:click={add}>Add</button>
</div>

<style>
    #wrapper {
        display: flex;
        gap: 0.5em;
        align-items: center;
        padding: 0.4em 0.8em;
        background: var(--surface);
        border-top: 1px solid var(--border);
        font-family: var(--code-font);
        color: var(--muted);
    }
    input[type="text"] {
        border: 1px solid var(--border);
        border-radius: 6px;
        padding: 0.25em 0.5em;
        font-family: var(--code-font);
    }
    input[type="checkbox"] {
        accent-color: var(--accent);
    }
    button {
        font-size: 0.9rem;
    }
</style>
