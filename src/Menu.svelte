<script lang="ts">
    import {t} from "svelte-i18n-lingui"
    import {createEventDispatcher} from "svelte"
    import LanguageSwitcher from "./LanguageSwitcher.svelte"
    import Logo from "./Logo.svelte"
    import About from "./About.svelte"
    const dispatch = createEventDispatcher()

    export let screen: string

    let about: About
</script>

<div id="menu">
    <h1><Logo /> {$t`Git Time Travel`}</h1>
    <nav>
        <button
            class:active={screen === "levels" || screen === "level"}
            on:click={() => dispatch("navigate", "levels")}
        >
            {$t`Levels`}
        </button>
        <button
            class:active={screen === "game"}
            on:click={() => dispatch("navigate", "game")}
        >
            {$t`Game`}
        </button>
        <button
            class:active={screen === "achievements"}
            on:click={() => dispatch("navigate", "achievements")}
        >
            {$t`Achievements`}
        </button>
    </nav>
    <span class="filler"></span>
    <button class="icon" title={$t`About`} on:click={() => about.open()}>
        ⓘ
    </button>
    <a
        href="https://github.com/dzabel/oh-my-git-2"
        target="_blank"
        rel="noopener"
    >
        GitHub
    </a>
    <LanguageSwitcher />
</div>
<About bind:this={about} />

<style>
    #menu {
        background: var(--surface);
        border-bottom: 1px solid var(--border);
        display: flex;
        align-items: center;
        gap: 1em;
        height: 56px;
        padding: 0 1em;
        flex-shrink: 0;
    }
    h1 {
        display: flex;
        align-items: center;
        gap: 0.5em;
        font-size: 1.15rem;
        margin: 0;
        white-space: nowrap;
    }
    nav {
        display: flex;
        gap: 0.25em;
        margin-left: 1.5em;
    }
    nav button {
        font-size: 0.95rem;
        font-weight: 500;
        border: none;
        background: none;
        color: var(--muted);
        padding: 0.45em 0.9em;
        margin: 0;
    }
    nav button:hover {
        background: var(--surface-2);
        color: var(--text);
    }
    nav button.active {
        background: var(--accent-soft);
        color: var(--accent);
        font-weight: 600;
    }
    .filler {
        flex: 1;
    }
    .icon {
        font-size: 1.1rem;
        border: none;
        background: none;
        color: var(--muted);
        padding: 0.2em 0.4em;
        margin: 0;
    }
    a {
        text-decoration: none;
        color: var(--muted);
        font-size: 0.95rem;
    }
    a:hover {
        color: var(--text);
    }
</style>
