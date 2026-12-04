<script lang="ts">
    import languages from "../languages.ts"
    import {language, setLanguage} from "./i18n.ts"

    const names: Record<string, string> = {
        en: "English",
        de: "Deutsch",
    }

    function change(e: Event) {
        setLanguage((e.target as HTMLSelectElement).value)
    }
</script>

<div id="lang-switch">
    <select value={$language} on:change={change} aria-label="Language">
        {#each languages as l}
            <option value={l}>{names[l] ?? l}</option>
        {/each}
    </select>
</div>

<style>
    #lang-switch {
        z-index: 10;
    }
    select {
        font-size: 0.9rem;
        font-family: var(--ui-font);
        color: var(--text);
        background: var(--surface);
        padding: 0.3em 0.5em;
        border: 1px solid var(--border);
        border-radius: 8px;
        cursor: pointer;
    }
</style>
