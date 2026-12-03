<script lang="ts">
    import {onMount} from "svelte"
    import {t, gt} from "svelte-i18n-lingui"
    import {createEventDispatcher} from "svelte"
    import {get} from "svelte/store"

    import TerminalSvelte from "./Terminal.svelte"
    import RepositorySvelte from "./Repository.svelte"
    import CardSvelte from "./Card.svelte"
    import StateIndicator from "./StateIndicator.svelte"

    import {Terminal} from "linux-browser-shell"
    import {Repository} from "./repository.ts"
    import {
        Achievement,
        AchievementTracker,
        getAchievements,
    } from "./achievements.ts"
    import {
        Battle,
        CommandCard,
        RequirePlaceholderState,
        buildCard,
        levelCards,
    } from "./cards.ts"
    import {Level} from "./levels/level.ts"
    import {LevelRunner} from "./levels/engine.ts"
    import {saveSolved} from "./progress.ts"
    import {language} from "./i18n.ts"
    const dispatch = createEventDispatcher()

    export let level: Level
    export let backgroundTerminal: Terminal
    export let foregroundTerminal: Terminal

    let runner = new LevelRunner(level, backgroundTerminal, get(language))
    // Show texts in the new language when the player switches it.
    $: runner.level = level

    let repos: Repository[] = []
    let goals: [string, boolean][] = []
    let solved = false
    let usedCards = false
    let shownTips = 0
    let loading = true
    let messages: string[] = []

    let battle = new Battle([], () => {})
    let cards = level.cards
        .filter((name) => levelCards[name] !== undefined)
        .map((name) => buildCard(levelCards[name]) as CommandCard)

    let tracker = AchievementTracker.withAllAchievements((achievement) => {
        notify(`🏆 ${gt(achievement.description)}`)
    })
    let achievements: Record<string, Achievement> = getAchievements()

    onMount(async () => {
        await runner.construct()
        repos = runner
            .repoNames()
            .map(
                (name) =>
                    new Repository(runner.repoPath(name), backgroundTerminal),
            )
        foregroundTerminal.send(`cd ${runner.repoPath("yours")} && clear\n`)
        foregroundTerminal.onUserCommand(updateACoupleOfTimes)
        battle.onHiddenCommand(runCommand)
        battle.onSideEffect(async () => {
            battle = battle
        })
        await update(false)
        loading = false
    })

    let updating = false
    let updateAgain = false

    async function update(trackAchievements = true) {
        if (updating) {
            updateAgain = true
            return
        }
        updating = true
        do {
            updateAgain = false
            let before = repos.map((r) => r.clone())

            // Runs the [actions] of the level, and checks the goals.
            goals = await runner.check()
            for (let repo of repos) {
                await repo.update()
            }
            repos = repos

            if (trackAchievements) {
                let others: [Repository, Repository][] = repos
                    .slice(1)
                    .map((repo, i) => [before[i + 1], repo])
                tracker.update(before[0], repos[0], others)
            }
            for (let hint of await runner.hints()) {
                notify(`💬 ${hint}`)
            }
            if (!solved && goals.length > 0 && goals.every(([_, ok]) => ok)) {
                solved = true
                saveSolved(level.id(), usedCards)
            }
        } while (updateAgain)
        updating = false
    }

    // Commands can take a moment, so we check twice.
    function updateACoupleOfTimes() {
        setTimeout(update, 500)
        setTimeout(update, 2500)
    }

    function notify(message: string) {
        messages = [...messages, message]
        setTimeout(() => {
            messages = messages.filter((m) => m !== message)
        }, 8000)
    }

    // Cards type their command into the player's terminal, so you can see
    // which Git command they use.
    async function runCommand(command: string) {
        usedCards = true
        foregroundTerminal.send(command + "\n")
        updateACoupleOfTimes()
        return {output: "", exit_code: 0}
    }

    function playCard(card: CommandCard) {
        battle.playCard(card)
        battle = battle
    }

    function resolvePlaceholder(value: string) {
        if (battle.state instanceof RequirePlaceholderState) {
            battle.state.resolveNext(value)
            battle = battle
        }
    }

    // "refs/heads/main" => "main", "refs/remotes/friend/main" => "friend/main"
    function refName(id: string): string {
        return id.replace(/^refs\/(heads|tags|remotes)\//, "")
    }

    // Level texts: `code`, and lines indented with four spaces are commands.
    function format(text: string): string {
        return escape(text)
            .split(/\n\s*\n/)
            .map((paragraph) => {
                let lines = paragraph.split("\n").map((line) => {
                    if (line.startsWith("    ")) {
                        return `<code class="block">${line.trim()}</code>`
                    }
                    return line.replace(/`([^`]+)`/g, "<code>$1</code>") + " "
                })
                return `<p>${lines.join("")}</p>`
            })
            .join("")
    }

    // A single line, like a goal: only `code`.
    function formatLine(text: string): string {
        return escape(text).replace(/`([^`]+)`/g, "<code>$1</code>")
    }

    function escape(text: string): string {
        return text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
    }
</script>

<div id="state">
    <StateIndicator
        {battle}
        on:textEntered={(e) => resolvePlaceholder(e.detail)}
    />
</div>

<div id="messages">
    {#each messages as message}
        <div class="message">{message}</div>
    {/each}
</div>

<div id="grid">
    <div id="repos">
        {#if loading}
            <div id="loading">{$t`Setting up the level...`}</div>
        {/if}
        {#each repos as repo}
            <RepositorySvelte
                {repo}
                deletable={false}
                on:clickFile={(e) => resolvePlaceholder(e.detail.file.name)}
                on:clickNode={(e) => resolvePlaceholder(refName(e.detail))}
                on:swapDir={(e) => {
                    foregroundTerminal.send(`cd ${e.detail}\n`)
                }}
            />
        {/each}
    </div>
    <div id="level">
        <h2>{level.title}</h2>
        {@html format(level.description[0])}
        {#each level.description.slice(1, shownTips + 1) as tip}
            <div class="tip">{@html format(tip)}</div>
        {/each}
        {#if shownTips < level.description.length - 1}
            <button on:click={() => shownTips++}>💡 {$t`Show a tip`}</button>
        {/if}
        {#if level.cli !== ""}
            <div class="cli">{@html format(level.cli)}</div>
        {/if}

        {#if goals.length > 0}
            <h3>{$t`Goals`}</h3>
            <ul class="goals">
                {#each goals as [description, ok]}
                    <li class:ok>
                        {ok ? "✅" : "⬜"}
                        {@html formatLine(description)}
                    </li>
                {/each}
            </ul>
        {/if}

        {#if level.achievements.length > 0}
            <h3>{$t`Achievements in this level`}</h3>
            <ul class="achievements">
                {#each level.achievements as id}
                    {#if achievements[id]}
                        <li>🏆 {$t(achievements[id].description)}</li>
                    {/if}
                {/each}
            </ul>
        {/if}

        {#if solved}
            <div class="congrats">
                {#if level.congrats !== ""}
                    {@html format(level.congrats)}
                {:else}
                    <p>{$t`Good job, you solved the level!`}</p>
                {/if}
                <button on:click={() => dispatch("nextLevel")}>
                    {$t`Next level`} ➡️
                </button>
            </div>
        {/if}
    </div>
    <div id="screen">
        <TerminalSvelte terminal={foregroundTerminal} />
    </div>
    {#if cards.length > 0}
        <div id="hand">
            {#each cards as card, index}
                <CardSvelte
                    {card}
                    {index}
                    hand={true}
                    playable={true}
                    active={battle.activeCard === card}
                    on:click={() => playCard(card)}
                />
            {/each}
        </div>
    {/if}
</div>

<style>
    #grid {
        flex: 1;
        display: grid;
        grid-template-columns: 2fr 30em;
        grid-template-rows: 3fr 2fr auto;
        grid-template-areas:
            "repos level"
            "repos screen"
            "hand hand";
        overflow: hidden;
        min-height: 0;
    }
    #repos {
        grid-area: repos;
        display: flex;
        gap: 2px;
        flex-direction: column;
        overflow: hidden;
        background: black;
        position: relative;
    }
    #loading {
        color: white;
        padding: 1em;
    }
    #level {
        grid-area: level;
        overflow: auto;
        background: lightgrey;
        padding: 0.5em 1em;
    }
    #level h2 {
        font-size: 1.6em;
        margin-bottom: 0.5em;
    }
    #level h3 {
        font-weight: bold;
        margin-top: 1em;
    }
    #level :global(p) {
        margin: 0.5em 0;
    }
    #level :global(code) {
        font-family: Iosevka, monospace;
        background: rgba(255, 255, 255, 0.6);
        padding: 0 0.2em;
    }
    #level :global(code.block) {
        display: block;
        margin: 0.2em 0 0.2em 1em;
    }
    .tip,
    .cli {
        border-left: 0.3em solid grey;
        padding-left: 0.5em;
        margin: 0.5em 0;
    }
    .cli {
        color: #444;
    }
    ul {
        list-style: none;
        padding: 0;
    }
    .goals li.ok {
        color: darkgreen;
    }
    .congrats {
        background: #b6e3a8;
        padding: 0.5em;
        border-radius: 0.5em;
        margin-top: 1em;
    }
    button {
        font-size: 1rem;
        margin: 0.3em 0;
        padding: 0.3em 0.8em;
        border-radius: 0.4em;
        border: none;
        cursor: pointer;
    }
    #screen {
        grid-area: screen;
        font-family: Iosevka;
        overflow: auto;
    }
    #hand {
        grid-area: hand;
        padding-top: 2.5em;
        display: flex;
        gap: 1em;
        justify-content: center;
        overflow-x: auto;
        background: #b59e77;
        padding: 0.5em;
    }
    /* Cards are played by clicking. Only grow them a little on hover, so
       they still fit into the hand. */
    #hand :global(.card.playable) {
        cursor: pointer;
    }
    #hand :global(.card.playable:hover) {
        transform: scale(1.08);
    }
    #state {
        position: absolute;
        left: 50%;
        transform: translateX(-50%);
        bottom: 14.3em;
        z-index: 999;
    }
    #messages {
        position: absolute;
        top: 3em;
        left: 50%;
        transform: translateX(-50%);
        z-index: 1000;
        display: flex;
        flex-direction: column;
        gap: 0.5em;
    }
    .message {
        background: #227a38;
        color: white;
        padding: 0.5em 1em;
        border-radius: 0.5em;
        font-size: 1.2em;
    }
</style>
