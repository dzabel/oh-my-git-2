<script lang="ts">
    import {t} from "svelte-i18n-lingui"
    import {Achievement, getAchievements, loadUnlocked} from "./achievements.ts"
    import {Chapter} from "./levels/level.ts"
    import {chapterNames, isBonusUnlocked} from "./progress.ts"
    import {devMode} from "./config.ts"

    export let chapters: Chapter[]

    let achievements: Record<string, Achievement> = getAchievements()
    let unlocked = loadUnlocked()

    // For every achievement, the first level that teaches it.
    function whereToLearn(id: string): [Chapter, string] | null {
        for (let chapter of chapters) {
            for (let level of chapter.levels) {
                if (level.achievements.includes(id)) {
                    return [chapter, level.title]
                }
            }
        }
        return null
    }

    // The achievements of the bonus levels are in their own group, which is
    // only shown when the bonus levels are unlocked. They don't count for
    // the diploma.
    $: bonusUnlocked = isBonusUnlocked(chapters, $devMode)
    $: bonusIDs = Object.keys(achievements).filter(
        (id) => whereToLearn(id)?.[0].bonus,
    )
    $: shownIDs = Object.keys(achievements).filter(
        (id) => bonusUnlocked || !bonusIDs.includes(id),
    )
    $: shownUnlocked = unlocked.filter((id) => shownIDs.includes(id))

    // Achievements grouped by the chapter that teaches them. The others can
    // be found in the sandbox.
    $: groups = chapters
        .filter((chapter) => !chapter.bonus)
        .map((chapter): [string, string[]] => [
            chapter.slug,
            Object.keys(achievements).filter(
                (id) => whereToLearn(id)?.[0] === chapter,
            ),
        ])
        .concat([
            ["bonus", bonusUnlocked ? bonusIDs : []],
            [
                "sandbox",
                Object.keys(achievements).filter((id) => !whereToLearn(id)),
            ],
        ])
        .filter(([_, ids]) => ids.length > 0)
</script>

<div id="wrapper">
    <div class="summary">
        <p>
            {$t`${shownUnlocked.length} of ${shownIDs.length} achievements unlocked.`}
        </p>
        <div class="bar">
            <div
                style="width: {(100 * shownUnlocked.length) /
                    shownIDs.length}%"
            ></div>
        </div>
    </div>
    <div class="groups">
        {#each groups as [slug, ids]}
            <section>
                <h2>
                    {chapterNames[slug] ? $t(chapterNames[slug]) : slug}
                </h2>
                <ul>
                    {#each ids as id}
                        <li class:unlocked={unlocked.includes(id)}>
                            <span class="icon">
                                {unlocked.includes(id) ? "🏆" : "🔒"}
                            </span>
                            <span class="text">
                                {$t(achievements[id].description)}
                                {#if !unlocked.includes(id)}
                                    <span class="where">
                                        {#if whereToLearn(id)}
                                            {$t`Learn it in: ${whereToLearn(id)?.[1] ?? ""}`}
                                        {:else}
                                            {$t`Try it in the sandbox!`}
                                        {/if}
                                    </span>
                                {/if}
                            </span>
                        </li>
                    {/each}
                </ul>
            </section>
        {/each}
    </div>
</div>

<style>
    #wrapper {
        flex: 1;
        overflow: auto;
        background: var(--bg);
        padding: 1.5em 2.5em 3em;
    }
    .summary,
    .groups {
        max-width: 80em;
        margin: 0 auto;
    }
    .summary {
        display: flex;
        align-items: center;
        gap: 1em;
        margin-bottom: 1.5em;
    }
    .summary p {
        margin: 0;
        font-weight: 600;
    }
    .bar {
        flex: 1;
        max-width: 20em;
        height: 8px;
        background: var(--border);
        border-radius: 4px;
        overflow: hidden;
    }
    .bar div {
        height: 100%;
        background: var(--success);
    }
    .groups {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(26em, 1fr));
        gap: 1em;
        align-items: start;
    }
    section {
        background: var(--surface);
        border: 1px solid var(--border);
        border-radius: var(--radius);
        box-shadow: var(--shadow-sm);
        padding: 0.8em 1.1em;
    }
    h2 {
        font-size: 1.05em;
        margin: 0 0 0.5em 0;
    }
    ul {
        list-style: none;
        padding: 0;
        margin: 0;
    }
    li {
        display: flex;
        gap: 0.6em;
        padding: 0.4em 0;
        border-top: 1px solid var(--surface-2);
        color: var(--muted);
    }
    li:first-child {
        border-top: none;
    }
    .icon {
        filter: grayscale(1);
        opacity: 0.5;
    }
    li.unlocked {
        color: var(--text);
        font-weight: 600;
    }
    li.unlocked .icon {
        filter: none;
        opacity: 1;
    }
    .where {
        display: inline-block;
        margin-left: 0.3em;
        font-size: 0.8em;
        background: var(--surface-2);
        border-radius: 999px;
        padding: 0 0.6em;
    }
</style>
