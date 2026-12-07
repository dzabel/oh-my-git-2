<script lang="ts">
    import {onMount} from "svelte"
    import {t, gt} from "svelte-i18n-lingui"
    import {createEventDispatcher} from "svelte"
    import {get} from "svelte/store"

    import TerminalSvelte from "./Terminal.svelte"
    import Splitter from "./Splitter.svelte"
    import RepositorySvelte from "./Repository.svelte"
    import CardSvelte from "./Card.svelte"
    import StateIndicator from "./StateIndicator.svelte"

    import {Terminal} from "./shell.ts"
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
    import {saveSolved, wasBonusUnlocked} from "./progress.ts"
    import {devMode} from "./config.ts"
    import {language} from "./i18n.ts"
    const dispatch = createEventDispatcher()

    export let level: Level
    export let backgroundTerminal: Terminal
    export let foregroundTerminal: Terminal

    let runner = new LevelRunner(level, backgroundTerminal, get(language))
    // Show texts in the new language when the player switches it.
    $: runner.level = level
    $: runner.lang = $language
    // The files of the level stay in the language they were created in.
    let setupLanguage = get(language)

    let repos: Repository[] = []
    let goals: [string, boolean][] = []
    let solved = false
    let usedCards = false
    let shownTips = 0
    let loading = true
    let messages: string[] = []

    // The level text can be collapsed, to give the terminal more room.
    let collapsed = false

    // The player can drag the width of the right column, and the height of
    // the level text. null is the default size.
    let rightWidth: number | null = null
    let levelHeight: number | null = null
    let levelDiv: HTMLDivElement
    let screenDiv: HTMLDivElement
    $: columns = `1fr 6px ${rightWidth === null ? "minmax(min(32em, 45vw), 40%)" : rightWidth + "px"}`
    $: rows = `${levelHeight === null || collapsed ? "auto" : levelHeight + "px"} 6px 1fr auto`
    try {
        collapsed = localStorage.getItem("omg.levelTextCollapsed") === "true"
    } catch (_) {
        // No storage (e.g. blocked cookies): the text starts expanded.
    }
    function toggleText() {
        collapsed = !collapsed
        try {
            localStorage.setItem("omg.levelTextCollapsed", String(collapsed))
        } catch (_) {}
    }

    let battle = new Battle([], () => {})
    let cards = level.cards
        .filter((name) => levelCards[name] !== undefined)
        .map((name) => buildCard(levelCards[name]) as CommandCard)

    // The bonus achievements are only tracked when the bonus levels are
    // unlocked, so they don't give the bonus away.
    let tracker = AchievementTracker.withAllAchievements(
        (achievement) => {
            notify(`🏆 ${gt(achievement.description)}`)
        },
        wasBonusUnlocked(get(devMode)),
    )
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
        // An error (like a file that a running command just removed) must not
        // stop all later updates.
        try {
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
                if (
                    !solved &&
                    goals.length > 0 &&
                    goals.every(([_, ok]) => ok)
                ) {
                    solved = true
                    collapsed = false
                    saveSolved(level.id(), usedCards)
                }
            } while (updateAgain)
        } finally {
            updating = false
        }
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

<div
    id="grid"
    style:grid-template-columns={columns}
    style:grid-template-rows={rows}
>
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
    <Splitter
        bind:size={rightWidth}
        sign={-1}
        min={320}
        max={Math.max(window.innerWidth - 300, 320)}
        measure={() => screenDiv.offsetWidth}
        storageKey="omg.layout.rightWidth"
    />
    <div
        id="level"
        class:collapsed
        class:sized={levelHeight !== null}
        bind:this={levelDiv}
    >
        <div class="level-head">
            <h2>{level.title}</h2>
            <button
                class="toggle"
                title={collapsed ? $t`Show the text` : $t`Hide the text`}
                on:click={toggleText}
            >
                {collapsed ? "▾" : "▴"}
            </button>
        </div>
        {#if level.localizedSetup && $language !== setupLanguage}
            <div class="notice">
                {$t`The files are still in the previous language. Restart the level to get them in the new one.`}
                <button on:click={() => dispatch("restart")}>
                    ↻ {$t`Restart level`}
                </button>
            </div>
        {/if}
        {#if !collapsed}
            {@html format(level.description[0])}
            {#each level.description.slice(1, shownTips + 1) as tip}
                <div class="tip">{@html format(tip)}</div>
            {/each}
            {#if shownTips < level.description.length - 1}
                <button on:click={() => shownTips++}>
                    💡 {$t`Show a tip`}
                </button>
            {/if}
            {#if level.cli !== ""}
                <div class="cli">{@html format(level.cli)}</div>
            {/if}
        {/if}

        {#if goals.length > 0}
            <h3>{$t`Goals`}</h3>
            <ul class="goals">
                {#each goals as [description, ok]}
                    <li class:ok>
                        <span class="check">{ok ? "✓" : ""}</span>
                        <span>{@html formatLine(description)}</span>
                    </li>
                {/each}
            </ul>
        {/if}

        {#if level.achievements.length > 0 && !collapsed}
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
                <button class="primary" on:click={() => dispatch("nextLevel")}>
                    {$t`Next level`} ➡️
                </button>
            </div>
        {/if}
    </div>
    <div class="hsplit">
        <Splitter
            bind:size={levelHeight}
            direction="row"
            min={80}
            max={Math.max(window.innerHeight - 250, 80)}
            measure={() => levelDiv.offsetHeight}
            storageKey="omg.layout.levelHeight"
        />
    </div>
    <div id="screen" bind:this={screenDiv}>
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
        grid-template-areas:
            "repos vsplit level"
            "repos vsplit hsplit"
            "repos vsplit screen"
            "hand vsplit screen";
        overflow: hidden;
        min-height: 0;
    }
    #repos {
        grid-area: repos;
        display: flex;
        gap: 1px;
        flex-direction: column;
        overflow: hidden;
        background: var(--border);
        position: relative;
    }
    #loading {
        color: var(--muted);
        background: var(--surface);
        padding: 1em;
        flex: 1;
    }
    #level {
        grid-area: level;
        overflow: auto;
        background: var(--surface);
        padding: 0.75em 1.25em;
        line-height: 1.6;
        max-height: 40vh;
    }
    #level.sized:not(.collapsed) {
        max-height: none;
    }
    #grid > :global(.splitter.column) {
        grid-area: vsplit;
    }
    .hsplit {
        grid-area: hsplit;
        display: flex;
        flex-direction: column;
    }
    .level-head {
        display: flex;
        align-items: flex-start;
        gap: 0.5em;
    }
    .level-head h2 {
        flex: 1;
    }
    .toggle {
        font-size: 1rem;
        line-height: 1.2;
        margin: 0.3em 0 0 0;
        padding: 0.1em 0.55em;
        color: var(--muted);
    }
    #level.collapsed h3 {
        margin-top: 0.2em;
    }
    #level h2 {
        font-size: 1.4em;
        margin: 0.2em 0 0.4em 0;
    }
    #level h3 {
        font-size: 0.8em;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--muted);
        margin-top: 1.2em;
    }
    #level :global(p) {
        margin: 0.5em 0;
    }
    #level :global(code) {
        font-family: var(--code-font);
        background: var(--surface-2);
        border: 1px solid var(--border);
        border-radius: 4px;
        padding: 0 0.25em;
    }
    #level :global(code.block) {
        display: block;
        margin: 0.2em 0 0.2em 1em;
    }
    .tip,
    .cli {
        background: var(--accent-soft);
        border-left: 3px solid var(--accent);
        border-radius: 0 8px 8px 0;
        padding: 0.4em 0.8em;
        margin: 0.6em 0;
    }
    .notice {
        background: #fffbeb;
        border-left: 3px solid var(--head);
        border-radius: 0 8px 8px 0;
        padding: 0.4em 0.8em;
        margin: 0.6em 0;
    }
    .notice button {
        display: block;
        margin-top: 0.4em;
    }
    .cli {
        background: var(--surface-2);
        border-left-color: var(--muted);
        color: var(--muted);
    }
    ul {
        list-style: none;
        padding: 0;
    }
    .goals li {
        display: flex;
        gap: 0.6em;
        align-items: baseline;
        margin: 0.3em 0;
    }
    .check {
        flex-shrink: 0;
        width: 1.1em;
        height: 1.1em;
        line-height: 1.1em;
        border: 2px solid var(--border);
        border-radius: 50%;
        text-align: center;
        font-size: 0.85em;
        font-weight: bold;
        color: white;
        position: relative;
        top: 0.15em;
    }
    .goals li.ok .check {
        background: var(--success);
        border-color: var(--success);
    }
    .goals li.ok {
        color: var(--muted);
    }
    .congrats {
        background: var(--success-soft);
        border: 1px solid #bbf7d0;
        padding: 0.6em 1em;
        border-radius: var(--radius);
        margin-top: 1em;
    }
    button {
        font-size: 0.95rem;
        margin: 0.3em 0;
        padding: 0.35em 0.9em;
    }
    #screen {
        grid-area: screen;
        font-family: var(--code-font);
        overflow: auto;
        background: var(--terminal);
        padding: 8px;
    }
    #screen :global(.xterm-viewport),
    #screen :global(.xterm-screen),
    #screen :global(.xterm-rows) {
        background-color: var(--terminal) !important;
    }
    #hand {
        grid-area: hand;
        display: flex;
        gap: 1em;
        /* "safe": if the cards don't fit, they scroll instead of being cut
           off on the left. */
        justify-content: safe center;
        overflow-x: auto;
        background: var(--surface-2);
        border-top: 1px solid var(--border);
        padding: 1em 0.5em 0.75em;
        font-size: 0.85em;
    }
    /* Cards are played by clicking. They lift a little on hover, so their
       title always stays visible. */
    #hand :global(.card.playable) {
        cursor: pointer;
        transition:
            transform 0.15s ease-out,
            box-shadow 0.15s;
    }
    #hand :global(.card.playable:hover) {
        transform: translateY(-6px);
        box-shadow: var(--shadow);
    }
    #state {
        position: absolute;
        left: 30%;
        transform: translateX(-50%);
        bottom: 14.3em;
        z-index: 999;
    }
    #messages {
        position: absolute;
        top: 4.5em;
        left: 30%;
        transform: translateX(-50%);
        z-index: 1000;
        display: flex;
        flex-direction: column;
        gap: 0.5em;
    }
    .message {
        background: var(--surface);
        color: var(--text);
        border: 1px solid var(--border);
        border-left: 4px solid var(--success);
        box-shadow: var(--shadow);
        padding: 0.6em 1em;
        border-radius: 10px;
        font-size: 1.05em;
        max-width: 40em;
    }
</style>
