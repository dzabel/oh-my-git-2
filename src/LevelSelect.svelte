<script lang="ts">
    import {t} from "svelte-i18n-lingui"
    import {createEventDispatcher} from "svelte"
    import Win from "./Win.svelte"
    import Credits from "./Credits.svelte"
    import {Chapter, Level} from "./levels/level.ts"
    import {getAchievements, loadUnlocked} from "./achievements.ts"
    import {
        loadSolved,
        isMastered,
        chapterNames,
        missingForBonus,
        isBonusUnlocked,
    } from "./progress.ts"
    import {devMode} from "./config.ts"
    const dispatch = createEventDispatcher()

    export let chapters: Chapter[]

    let solved = loadSolved()
    let unlocked = loadUnlocked()
    let achievements: Record<string, any> = getAchievements()

    // The achievements of an unsolved level that the player already
    // unlocked somewhere else, for example in the game. The level is only
    // marked, it doesn't count as solved.
    function known(level: Level): string[] {
        if (solved[level.id()] !== undefined) {
            return []
        }
        return level.achievements.filter(
            (id) => unlocked.includes(id) && achievements[id],
        )
    }

    $: anyKnown = chapters.some((c) =>
        c.levels.some((l) => known(l).length > 0),
    )
    let showDiploma = false

    $: allMastered = chapters
        .filter((c) => c.slug !== "sandbox" && !c.bonus)
        .every((c) => isMastered(c))

    // The bonus chapters are shown when they are unlocked, otherwise there
    // is a teaser with their names.
    $: bonusUnlocked = isBonusUnlocked(chapters, $devMode)
    $: bonusChapters = chapters.filter((c) => c.bonus)
    $: shownChapters = bonusUnlocked
        ? chapters
        : chapters.filter((c) => !c.bonus)
    $: missing = missingForBonus(chapters, solved)
    $: required = missingForBonus(chapters, {})

    // The diploma gets a bonus stamp when all bonus levels are solved. The
    // developer mode shows both, for testing.
    $: bonus =
        $devMode ||
        bonusChapters.every((c) => solvedCount(c) === c.levels.length)
            ? bonusChapters.map((c) =>
                  chapterNames[c.slug] ? $t(chapterNames[c.slug]) : c.slug,
              )
            : []

    function solvedCount(chapter: Chapter): number {
        return chapter.levels.filter((l) => solved[l.id()] !== undefined).length
    }
</script>

{#if showDiploma}
    <Win {bonus} on:closeDiploma={() => (showDiploma = false)} />
{:else}
    <div id="wrapper">
        {#if allMastered || $devMode}
            <button
                id="diploma"
                class="primary"
                on:click={() => (showDiploma = true)}
            >
                🎓 {$t`Show your Git diploma`}
            </button>
        {/if}
        {#if anyKnown}
            <p class="legend">
                <span class="known-chip">{$t`You know this`}</span>
                {$t`You already unlocked the achievements of these levels, for example in the game. Play them to solve them.`}
            </p>
        {/if}
        {#each shownChapters as chapter, c}
            {#if chapter.bonus && !shownChapters[c - 1]?.bonus}
                <h2 class="bonus-head">⭐ {$t`Bonus levels`}</h2>
            {/if}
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
                        {@const knownCount = known(level).length}
                        <button
                            class:solved={solved[level.id()] !== undefined}
                            class:known={knownCount > 0}
                            on:click={() => dispatch("openLevel", level)}
                        >
                            <span class="number">{c + 1}.{l + 1}</span>
                            <span class="title">
                                {level.title}
                                {#if knownCount > 0}
                                    <span class="known-chip">
                                        {knownCount ===
                                        level.achievements.length
                                            ? $t`You know this`
                                            : $t`Partly known`}
                                    </span>
                                    <!-- What is already unlocked, and what is missing. -->
                                    <span class="known-list">
                                        {#each level.achievements.filter((id) => achievements[id]) as id}
                                            <span
                                                class:unlocked={unlocked.includes(
                                                    id,
                                                )}
                                            >
                                                <span class="trophy">🏆</span>
                                                {$t(
                                                    achievements[id]
                                                        .description,
                                                )}
                                            </span>
                                        {/each}
                                    </span>
                                {/if}
                            </span>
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
        {#if !bonusUnlocked && bonusChapters.length > 0}
            <section class="chapter teaser">
                <h2 class="bonus-head">⭐ {$t`Bonus levels`} 🔒</h2>
                <div class="chapter-head">
                    <p>
                        {$t`Bonus levels for advanced players. Solve ${missing} more levels to unlock them.`}
                    </p>
                    <div class="bar">
                        <div
                            style="width: {(100 * (required - missing)) /
                                required}%"
                        ></div>
                    </div>
                </div>
                <ul>
                    {#each bonusChapters as chapter}
                        <li>
                            🔒 {chapterNames[chapter.slug]
                                ? $t(chapterNames[chapter.slug])
                                : chapter.slug}
                        </li>
                    {/each}
                </ul>
            </section>
        {/if}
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
    .levels button.known {
        border: 1px dashed var(--accent);
    }
    .known-chip {
        display: inline-block;
        margin-left: 0.3em;
        padding: 0 0.5em;
        border-radius: 999px;
        background: var(--accent-soft);
        color: var(--accent);
        font-size: 0.75em;
        font-weight: 600;
        white-space: nowrap;
    }
    .known-list {
        display: flex;
        flex-direction: column;
        gap: 0.15em;
        margin-top: 0.35em;
        font-size: 0.78em;
        font-weight: 400;
        line-height: 1.3;
        color: var(--muted);
    }
    .known-list > span {
        display: flex;
        gap: 0.35em;
    }
    .known-list .trophy {
        filter: grayscale(1);
        opacity: 0.45;
    }
    .known-list .unlocked {
        color: var(--text);
    }
    .known-list .unlocked .trophy {
        filter: none;
        opacity: 1;
    }
    .legend {
        max-width: 80rem;
        margin: 0 auto 1.5em auto;
        color: var(--muted);
        font-size: 0.9em;
    }
    .legend .known-chip {
        margin: 0 0.4em 0 0;
    }
    .bonus-head {
        max-width: 80rem;
        margin: 2em auto 1em auto;
        font-size: 1.5em;
    }
    .teaser {
        color: var(--muted);
    }
    .teaser .bonus-head {
        margin-top: 0;
    }
    .teaser p {
        margin: 0;
    }
    .teaser ul {
        list-style: none;
        padding: 0;
        display: flex;
        flex-wrap: wrap;
        gap: 0.75em;
    }
    .teaser li {
        padding: 0.8em 1em;
        border-radius: var(--radius);
        background: var(--surface-2);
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
