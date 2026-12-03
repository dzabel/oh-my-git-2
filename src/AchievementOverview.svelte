<script lang="ts">
    import {t} from "svelte-i18n-lingui"
    import {Achievement, getAchievements, loadUnlocked} from "./achievements.ts"
    import {Chapter} from "./levels/level.ts"
    import {chapterNames} from "./progress.ts"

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

    // Achievements grouped by the chapter that teaches them. The others can
    // be found in the sandbox.
    $: groups = chapters
        .map((chapter): [string, string[]] => [
            chapter.slug,
            Object.keys(achievements).filter(
                (id) => whereToLearn(id)?.[0] === chapter,
            ),
        ])
        .concat([
            [
                "sandbox",
                Object.keys(achievements).filter((id) => !whereToLearn(id)),
            ],
        ])
        .filter(([_, ids]) => ids.length > 0)
</script>

<div id="wrapper">
    <p>
        {$t`${unlocked.length} of ${Object.keys(achievements).length} achievements unlocked.`}
    </p>
    {#each groups as [slug, ids]}
        <h2>
            {chapterNames[slug] ? $t(chapterNames[slug]) : slug}
        </h2>
        <ul>
            {#each ids as id}
                <li class:unlocked={unlocked.includes(id)}>
                    {unlocked.includes(id) ? "🏆" : "🔒"}
                    {$t(achievements[id].description)}
                    {#if !unlocked.includes(id)}
                        <span class="where">
                            {#if whereToLearn(id)}
                                – {$t`Learn it in: ${whereToLearn(id)?.[1] ?? ""}`}
                            {:else}
                                – {$t`Try it in the sandbox!`}
                            {/if}
                        </span>
                    {/if}
                </li>
            {/each}
        </ul>
    {/each}
</div>

<style>
    #wrapper {
        flex: 1;
        overflow: auto;
        background: #ffe6c4;
        padding: 1em 2em;
        font-size: 1.1em;
    }
    h2 {
        font-size: 1.4em;
        margin: 1em 0 0.3em 0;
    }
    ul {
        list-style: none;
        padding: 0;
    }
    li {
        padding: 0.2em 0.5em;
        opacity: 0.6;
    }
    li.unlocked {
        opacity: 1;
        font-weight: bold;
    }
    .where {
        font-style: italic;
        font-weight: normal;
    }
</style>
