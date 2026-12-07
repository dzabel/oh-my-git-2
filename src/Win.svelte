<script lang="ts">
    import {t} from "svelte-i18n-lingui"
    import {createEventDispatcher} from "svelte"
    import {language, setLanguage} from "./i18n.ts"
    const dispatch = createEventDispatcher()

    // The names of the bonus chapters, when all bonus levels are solved.
    export let bonus: string[] = []

    let date = new Date().toISOString().split("T")[0]

    function print() {
        window.print()
    }
</script>

<div id="wrapper">
    <div id="diploma">
        <div id="header">
            <h1>{$t`Git Diploma`}</h1>
            <h2>{$t`Git Time Travel completed!`}</h2>
        </div>
        <div id="body">
            <p>
                {$t`Presented to:`}
                <input type="text" placeholder={$t`Your name here`} />
            </p>
            <p>{$t`For mastering the following skills:`}</p>
            <ul>
                <li>🪄 {$t`Creating repositories and commits`}</li>
                <li>🌿 {$t`Branching and merging`}</li>
                <li>☁️ {$t`Working with remotes`}</li>
                <li>🍒 {$t`Rebasing and cherry-picking`}</li>
                <li>🧹 {$t`Undoing mistakes and stashing changes`}</li>
                <li>🔎 {$t`Finding bugs with bisect, and tagging releases`}</li>
            </ul>
            {#if bonus.length > 0}
                <div id="bonus">
                    <strong>⭐ {$t`Bonus: Advanced Git techniques`}</strong>
                    <span>{bonus.join(" · ")}</span>
                </div>
            {/if}
            <br />
        </div>
        <div id="footer">
            <p>{$t`Date: ${date}`}</p>
        </div>
        <!-- The diploma can be printed in English or German. -->
        <div id="lang">
            <button
                class:active={$language === "en"}
                on:click={() => setLanguage("en")}
            >
                English
            </button>
            <button
                class:active={$language === "de"}
                on:click={() => setLanguage("de")}
            >
                Deutsch
            </button>
        </div>
        <button id="print" on:click={print}>🖨️ {$t`Print`}</button>
        <button
            id="close"
            on:click={() => {
                dispatch("closeDiploma")
            }}
        >
            X
        </button>
    </div>
</div>

<style>
    #wrapper {
        display: flex;
        justify-content: center;
        align-items: center;
        height: 100%;
        width: 100%;
        background: #ddd;
        position: relative;
    }

    #diploma {
        font-size: 180%;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: center;
        height: 90%;
        width: 50em;
        border-radius: 5px;
        box-shadow: 0 5px 5px rgba(0, 0, 0, 0.5);
        padding: 2em;
        background: white;
        position: relative;
    }

    #header {
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        width: 100%;
    }

    #body {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: center;
        width: 100%;
    }

    #body p {
        margin-bottom: 1em;
    }

    #cards {
        display: flex;
        gap: 1em;
        flex-wrap: wrap;
        font-size: 30%;
    }

    #footer {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        align-items: center;
        width: 100%;
    }
    #bonus {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0.2em;
        padding: 0.4em 1.2em;
        border: 3px double #900c3f;
        border-radius: 10px;
        color: #900c3f;
        font-size: 80%;
        transform: rotate(-2deg);
    }
    #lang {
        position: absolute;
        left: 0.5em;
        bottom: 0.5em;
        font-size: 60%;
    }
    #lang button.active {
        background-color: #900c3f;
        color: white;
    }
    #print {
        font-size: 140%;
        position: absolute;
        right: 0;
        bottom: 0;
        background-color: #900c3f;
        margin-bottom: 0.5em;
        color: white;
    }
    #close {
        font-size: 140%;
        position: absolute;
        right: 0;
        top: 0;
        background-color: #900c3f;
        margin-top: 0.5em;
        color: white;
    }
    @media print {
        @page {
            size: landscape;
        }
        #print,
        #lang,
        :global(#lang-switch) {
            display: none;
        }
        #diploma {
            box-shadow: none;
        }
        #close {
            display: none;
        }
    }
</style>
