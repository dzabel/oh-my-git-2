<script lang="ts">
    import {t} from "svelte-i18n-lingui"
    import Logo from "./Logo.svelte"
    import Credits from "./Credits.svelte"

    let dialog: HTMLDialogElement

    export function open() {
        dialog.showModal()
    }
</script>

<dialog
    bind:this={dialog}
    on:click={(e) => e.target === dialog && dialog.close()}
>
    <div class="content">
        <h2><Logo /> {$t`Git Time Travel`}</h2>
        <p>
            {$t`Learn Git step by step, with a small Linux that runs right in your browser.`}
        </p>
        <h3>{$t`Credits`}</h3>
        <p>
            <Credits />
        </p>
        <ul>
            <li>
                {$t`Source code`}:
                <a
                    href="https://github.com/dzabel/oh-my-git-2"
                    target="_blank"
                    rel="noopener"
                >
                    github.com/dzabel/oh-my-git-2
                </a>
            </li>
            <li>
                {$t`License`}:
                <a
                    href="https://blueoakcouncil.org/license/1.0.0"
                    target="_blank"
                    rel="noopener"
                >
                    Blue Oak Model License 1.0.0
                </a>
            </li>
            <li>
                {$t`Linux in the browser`}:
                <a
                    href="https://github.com/copy/v86"
                    target="_blank"
                    rel="noopener"
                >
                    v86
                </a>
                (BSD-2-Clause)
            </li>
        </ul>
        <form method="dialog">
            <button class="primary">{$t`Close`}</button>
        </form>
    </div>
</dialog>

<style>
    dialog {
        margin: auto;
        border: 1px solid var(--border);
        border-radius: var(--radius);
        box-shadow: var(--shadow);
        padding: 0;
        max-width: 34em;
        color: var(--text);
    }
    dialog::backdrop {
        background: rgba(15, 23, 42, 0.4);
    }
    .content {
        padding: 1.2em 1.5em;
        line-height: 1.6;
    }
    h2 {
        display: flex;
        align-items: center;
        gap: 0.4em;
        font-size: 1.3em;
        margin: 0 0 0.5em 0;
    }
    h3 {
        font-size: 0.8em;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--muted);
        margin: 1em 0 0.3em 0;
    }
    p {
        margin: 0.4em 0;
    }
    ul {
        padding-left: 1.2em;
        margin: 0.4em 0 1em 0;
    }
    a {
        color: var(--accent);
    }
    form {
        text-align: right;
    }
    button {
        font-size: 0.95rem;
        margin: 0;
    }
</style>
