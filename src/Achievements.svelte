<script lang="ts">
    import {t} from "svelte-i18n-lingui"
    import {AchievementTracker} from "./achievements.ts"
    import {createEventDispatcher} from "svelte"
    const dispatch = createEventDispatcher()

    export let tracker: AchievementTracker

    $: points = tracker.getPoints()
</script>

<div id="wrapper">
    <ul>
        {#each tracker.achievementProgresses as progress}
            <li
                class:fullfilled={progress.progress >= progress.target}
                class:peak={!progress.visible}
            >
                {$t(progress.achievement.description)}
            </li>
        {/each}
    </ul>
    {#if tracker.isComplete()}
        <button
            on:click={() => {
                dispatch("showDiploma")
            }}>Show Diploma</button
        >
    {:else}
        <br /><b>Complete all achievements to get your Git diploma!</b>
    {/if}
</div>

<style>
    #wrapper {
        background: var(--surface);
        border-left: 1px solid var(--border);
        padding: 0.5em 0.8em;
        min-height: 100%;
        box-sizing: border-box;
        font-size: 0.95em;
    }
    ul {
        list-style: none;
        padding: 0;
        margin: 0;
    }
    li {
        padding: 0.35em 0.5em 0.35em 2em;
        border-bottom: 1px solid var(--surface-2);
        position: relative;
    }
    li::before {
        content: "";
        position: absolute;
        left: 0.4em;
        top: 0.55em;
        width: 0.9em;
        height: 0.9em;
        border: 2px solid var(--border);
        border-radius: 50%;
        box-sizing: border-box;
    }
    .fullfilled {
        background: var(--success-soft);
        border-radius: 6px;
    }
    .fullfilled::before {
        content: "✓";
        background: var(--success);
        border-color: var(--success);
        color: white;
        font-size: 0.65em;
        font-weight: bold;
        width: 1.4em;
        height: 1.4em;
        line-height: 1.1em;
        text-align: center;
    }
    .peak {
        opacity: 0.35;
    }
    button {
        font-size: 0.95rem;
        margin: 0.8em 0;
    }
</style>
