<script lang="ts">
    import {t} from "svelte-i18n-lingui"
    import {createEventDispatcher} from "svelte"
    const dispatch = createEventDispatcher()

    import {
        Battle,
        PlayerTurnState,
        WaitingState,
        RequirePlaceholderState,
        FreeStringPlaceholder,
        RefPlaceholder,
        FilePlaceholder,
    } from "./cards.ts"

    export let battle: Battle
    let stateMessage: string
    let inputText: string
    let input: HTMLInputElement
    let showInput = false

    $: {
        showInput = false
        if (battle.state instanceof PlayerTurnState) {
            stateMessage = ""
        } else if (battle.state instanceof WaitingState) {
            stateMessage = $t`Waiting...`
        } else if (battle.state instanceof RequirePlaceholderState) {
            let currentPlaceholder = battle.state.currentPlaceholder()
            if (currentPlaceholder instanceof FilePlaceholder) {
                stateMessage = $t`Select file`
            } else if (currentPlaceholder instanceof RefPlaceholder) {
                stateMessage = $t`Select commit/branch/tag`
            } else if (currentPlaceholder instanceof FreeStringPlaceholder) {
                stateMessage = $t`Enter text: `
                showInput = true
                setTimeout(() => {
                    input.focus()
                }, 0.1)
            } else {
                stateMessage = $t`Unknown placeholder`
            }
        } else {
            stateMessage = $t`Unknown state :(`
        }
    }
</script>

{#if stateMessage != ""}
    <div>
        <span>{stateMessage}</span>
        <input
            type="text"
            bind:value={inputText}
            bind:this={input}
            style="display: {showInput ? 'inline' : 'none'}"
            on:keydown={(e) => {
                if (e.key === "Enter") {
                    dispatch("textEntered", inputText)
                    inputText = ""
                }
            }}
        />
    </div>
{/if}

<style>
    div {
        font-size: 1.2em;
        background: var(--surface);
        color: var(--text);
        border: 1px solid var(--border);
        border-left: 4px solid var(--accent);
        box-shadow: var(--shadow);
        padding: 0.5em 0.9em;
        border-radius: 10px;
        z-index: 1000;
        display: flex;
        gap: 0.6em;
        align-items: center;
        white-space: nowrap;
    }
    span {
        font-weight: 600;
    }
    input {
        border: 1px solid var(--border);
        border-radius: 6px;
        padding: 0.25em 0.5em;
        font-family: var(--code-font);
        font-size: 1em;
        outline-color: var(--accent);
    }
</style>
