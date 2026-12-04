<script context="module" lang="ts">
    import {Terminal} from "./shell.ts"

    // A terminal can be attached only once, and can't detach
    // it again. So every terminal gets its own div, which we move to the
    // component that currently shows it.
    const terminalDivs = new Map<Terminal, HTMLDivElement>()
</script>

<script lang="ts">
    import {onMount} from "svelte"

    let wrapper: HTMLDivElement

    export let terminal: Terminal

    export function type(text: string) {
        terminal.send(text)
    }

    onMount(() => {
        let terminalDiv = terminalDivs.get(terminal)
        if (terminalDiv) {
            wrapper.appendChild(terminalDiv)
        } else {
            terminalDiv = document.createElement("div")
            terminalDiv.className = "terminal"
            wrapper.appendChild(terminalDiv)
            terminal.attach(terminalDiv)
            terminalDivs.set(terminal, terminalDiv)
        }
    })
</script>

<div id="wrapper" bind:this={wrapper}></div>

<style>
    #wrapper {
        width: 100%;
        height: 100%;
        background: var(--terminal);
        overflow: hidden;
        display: flex;
    }
    #wrapper :global(.terminal) {
        flex: 1;
    }
</style>
