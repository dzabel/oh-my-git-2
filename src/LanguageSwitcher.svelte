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
        font-size: 100%;
        z-index: 10;
        margin: 0.5rem;
    }
    select {
        padding: 0.2em;
        border-radius: 0.4em;
        border-width: 0;
    }
</style>
