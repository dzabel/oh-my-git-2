<script lang="ts">
    import {t} from "svelte-i18n-lingui"
    import {createEventDispatcher} from "svelte"
    import LanguageSwitcher from "./LanguageSwitcher.svelte"
    const dispatch = createEventDispatcher()

    export let screen: string
</script>

<div id="menu">
    <h1>Oh My Git 2.0</h1>
    <h2>
        by <a href="https://bleeptrack.de" _target="blank">bleeptrack</a> &
        <a href="https://blinry.org" _target="blank">blinry</a>
    </h2>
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
    <a href="https://github.com/git-learning-game/oh-my-git-2" _target="blank"
        >GitHub</a
    >
    <LanguageSwitcher />
</div>

<style>
    #menu {
        background: grey;
        display: flex;
        align-items: center;
        gap: 1em;
    }
    #menu * {
        font-size: 1.3rem;
        color: black;
    }
    #menu h1 {
        margin-left: 0.5em;
    }
    nav {
        display: flex;
        gap: 0.5em;
        margin-left: 1em;
    }
    nav button {
        border: none;
        background: none;
        padding: 0.2em 0.6em;
        border-radius: 0.4em;
        cursor: pointer;
    }
    nav button.active {
        background: white;
    }
    .filler {
        flex: 1;
    }
    a {
        text-decoration: none;
        color: #244a87 !important;
    }
    a:hover {
        text-decoration: underline;
    }
</style>
