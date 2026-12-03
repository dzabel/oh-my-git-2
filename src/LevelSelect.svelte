<script lang="ts">
    import {t} from "svelte-i18n-lingui"
    import {createEventDispatcher} from "svelte"
    import Win from "./Win.svelte"
    import {Chapter} from "./levels/level.ts"
    import {loadSolved, isMastered, chapterNames} from "./progress.ts"
    const dispatch = createEventDispatcher()

    export let chapters: Chapter[]

    let solved = loadSolved()
    let showDiploma = false

    $: allMastered = chapters
        .filter((c) => c.slug !== "sandbox")
        .every((c) => isMastered(c))
</script>

{#if showDiploma}
    <Win on:closeDiploma={() => (showDiploma = false)} />
{:else}
    <div id="wrapper">
        {#if allMastered}
            <button id="diploma" on:click={() => (showDiploma = true)}>
                🎓 {$t`Show your Git diploma`}
            </button>
        {/if}
        {#each chapters as chapter}
            <div class="chapter">
                <h2>
                    {chapterNames[chapter.slug]
                        ? $t(chapterNames[chapter.slug])
                        : chapter.slug}
                    {#if isMastered(chapter)}
                        <span title={$t`Chapter mastered`}>🏅</span>
                    {/if}
                </h2>
                <div class="levels">
                    {#each chapter.levels as level}
                        <button
                            class:solved={solved[level.id()] !== undefined}
                            on:click={() => dispatch("openLevel", level)}
                        >
                            {level.title}
                            {#if solved[level.id()] === "cli"}
                                <span title={$t`Solved without cards`}>⌨️</span>
                            {:else if solved[level.id()] === "cards"}
                                <span title={$t`Solved`}>✔️</span>
                            {/if}
                        </button>
                    {/each}
                </div>
            </div>
        {/each}
    </div>
{/if}

<style>
    #wrapper {
        flex: 1;
        overflow: auto;
        background: #ffe6c4;
        padding: 1em 2em;
    }
    .chapter h2 {
        font-size: 1.5em;
        margin: 1em 0 0.5em 0;
    }
    .levels {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5em;
    }
    .levels button {
        font-size: 1.1em;
        padding: 0.5em 1em;
        border: none;
        border-radius: 0.5em;
        background: white;
        cursor: pointer;
    }
    .levels button.solved {
        background: #b6e3a8;
    }
    #diploma {
        font-size: 1.3em;
        padding: 0.5em 1em;
        border-radius: 0.5em;
        border: none;
        background: gold;
        cursor: pointer;
    }
</style>
