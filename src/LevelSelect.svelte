<script lang="ts">
    import {t} from "svelte-i18n-lingui"
    import {createEventDispatcher} from "svelte"
    import Win from "./Win.svelte"
    import Credits from "./Credits.svelte"
    import {Chapter} from "./levels/level.ts"
    import {loadSolved, isMastered, chapterNames} from "./progress.ts"
    const dispatch = createEventDispatcher()

    export let chapters: Chapter[]

    let solved = loadSolved()
    let showDiploma = false

    $: allMastered = chapters
        .filter((c) => c.slug !== "sandbox")
        .every((c) => isMastered(c))

    function solvedCount(chapter: Chapter): number {
        return chapter.levels.filter((l) => solved[l.id()] !== undefined).length
    }
</script>

{#if showDiploma}
    <Win on:closeDiploma={() => (showDiploma = false)} />
{:else}
    <div id="wrapper">
        {#if allMastered}
            <button
                id="diploma"
                class="primary"
                on:click={() => (showDiploma = true)}
            >
                🎓 {$t`Show your Git diploma`}
            </button>
        {/if}
        {#each chapters as chapter, c}
            <section class="chapter">
                <div class="chapter-head">
                    <h2>
                        {chapterNames[chapter.slug]
                            ? $t(chapterNames[chapter.slug])
                            : chapter.slug}
                        {#if isMastered(chapter)}
                            <span title={$t`Chapter mastered`}>🏅</span>
                        {/if}
                    </h2>
                    <span class="count">
                        {solvedCount(chapter)}/{chapter.levels.length}
                    </span>
                    <div class="bar">
                        <div
                            style="width: {(100 * solvedCount(chapter)) /
                                chapter.levels.length}%"
                        ></div>
                    </div>
                </div>
                <div class="levels">
                    {#each chapter.levels as level, l}
                        <button
                            class:solved={solved[level.id()] !== undefined}
                            on:click={() => dispatch("openLevel", level)}
                        >
                            <span class="number">{c + 1}.{l + 1}</span>
                            <span class="title">{level.title}</span>
                            {#if solved[level.id()] === "cli"}
                                <span
                                    class="badge"
                                    title={$t`Solved without cards`}
                                >
                                    ⌨
                                </span>
                            {:else if solved[level.id()] === "cards"}
                                <span class="badge" title={$t`Solved`}>✓</span>
                            {/if}
                        </button>
                    {/each}
                </div>
            </section>
        {/each}
        <footer>
            <Credits /> ·
            <a
                href="https://blueoakcouncil.org/license/1.0.0"
                target="_blank"
                rel="noopener"
            >
                {$t`License`}
            </a>
            ·
            <a
                href="https://github.com/copy/v86"
                target="_blank"
                rel="noopener"
            >
                v86
            </a>
        </footer>
    </div>
{/if}

<style>
    #wrapper {
        flex: 1;
        overflow: auto;
        background: var(--bg);
        padding: 1.5em 2.5em 3em;
    }
    .chapter {
        max-width: 80em;
        margin: 0 auto 2em auto;
    }
    .chapter-head {
        display: flex;
        align-items: center;
        gap: 0.8em;
        margin-bottom: 0.8em;
    }
    .chapter-head h2 {
        font-size: 1.25em;
        margin: 0;
    }
    .count {
        color: var(--muted);
        font-size: 0.9em;
        font-variant-numeric: tabular-nums;
    }
    .bar {
        flex: 1;
        max-width: 12em;
        height: 6px;
        background: var(--border);
        border-radius: 3px;
        overflow: hidden;
    }
    .bar div {
        height: 100%;
        background: var(--success);
        border-radius: 3px;
    }
    .levels {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
        gap: 0.75em;
    }
    .levels button {
        margin: 0;
        display: flex;
        align-items: center;
        gap: 0.7em;
        text-align: left;
        font-size: 1rem;
        font-weight: 500;
        padding: 0.8em 1em;
        border-radius: var(--radius);
        background: var(--surface);
        box-shadow: var(--shadow-sm);
        transition:
            transform 0.15s,
            box-shadow 0.15s;
    }
    .levels button:hover {
        transform: translateY(-2px);
        box-shadow: var(--shadow);
        background: var(--surface);
    }
    .number {
        flex-shrink: 0;
        min-width: 2.4em;
        text-align: center;
        font-size: 0.8em;
        font-weight: 600;
        color: var(--muted);
        background: var(--surface-2);
        border-radius: 6px;
        padding: 0.15em 0.3em;
        font-variant-numeric: tabular-nums;
    }
    .title {
        flex: 1;
    }
    .badge {
        flex-shrink: 0;
        width: 1.5em;
        height: 1.5em;
        line-height: 1.5em;
        text-align: center;
        border-radius: 50%;
        background: var(--success);
        color: white;
        font-size: 0.85em;
        font-weight: bold;
    }
    .levels button.solved {
        border-color: #86efac;
    }
    .levels button.solved .number {
        background: var(--success-soft);
        color: var(--success);
    }
    footer {
        max-width: 80rem;
        margin: 3em auto 0 auto;
        padding-top: 1em;
        border-top: 1px solid var(--border);
        color: var(--muted);
        font-size: 0.85em;
    }
    footer a {
        color: inherit;
    }
    #diploma {
        font-size: 1.1em;
        padding: 0.6em 1.2em;
        margin: 0 auto 1.5em auto;
        display: block;
    }
</style>
