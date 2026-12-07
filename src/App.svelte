<script lang="ts">
    import {onMount} from "svelte"
    import Menu from "./Menu.svelte"
    import DecisionSvelte from "./Decision.svelte"
    import BattleSvelte from "./Battle.svelte"
    import Path from "./Path.svelte"
    import WinSvelte from "./Win.svelte"
    import LevelSelect from "./LevelSelect.svelte"
    import LevelView from "./LevelView.svelte"
    import AchievementOverview from "./AchievementOverview.svelte"
    import {LinuxBrowserShell} from "./shell.ts"

    import {Battle, Adventure, Decision, Win} from "./cards.ts"
    import {t} from "svelte-i18n-lingui"
    import {language, initLanguage} from "./i18n.ts"
    import {zoom} from "./zoom.ts"
    import {loadChapters, Level} from "./levels/level.ts"
    import {writeFile, PROFILE, LEVEL_ROOT} from "./levels/engine.ts"
    import gitconfig from "./levels/gitconfig?raw"
    import {isBonusUnlocked} from "./progress.ts"
    import {devMode, initDevMode} from "./config.ts"

    let shell: LinuxBrowserShell
    let adventure: Adventure

    // Which screen is shown: "levels", "level", "achievements" or "game".
    let screen = "levels"
    let currentLevel: Level | null = null
    // Counts restarts of the current level, to create it again.
    let restarts = 0

    // The levels are loaded in the current language.
    $: chapters = loadChapters($language)

    // When the language changes, show the same level in the new language.
    $: if (currentLevel) {
        let id = currentLevel.id()
        let level = chapters.flatMap((c) => c.levels).find((l) => l.id() === id)
        if (level && level !== currentLevel) {
            currentLevel = level
        }
    }

    function nextLevel() {
        // Don't go to bonus levels that are still locked.
        let unlocked = isBonusUnlocked(chapters, $devMode)
        let levels = chapters
            .filter((c) => !c.bonus || unlocked)
            .flatMap((c) => c.levels)
        let index = levels.findIndex((l) => l.id() === currentLevel?.id())
        if (index >= 0 && index + 1 < levels.length) {
            currentLevel = levels[index + 1]
        } else {
            screen = "levels"
        }
    }

    let loadingProgress = 0

    function updateProgress(e: any) {
        console.log(e)
        loadingProgress = (e.loaded / e.total) * 95
    }

    onMount(() => {
        initLanguage()
        initDevMode()

        shell = new LinuxBrowserShell({
            bios: "./v86/seabios.bin",
            vga_bios: "./v86/vgabios.bin",
            initial_state: "./v86/initial-state.bin.zst",
            font: "monospace",
        })
        ;(window as any)["shell"] = shell

        shell.boot(/*updateProgress*/).then(async () => {
            //shell.setKeyboardActive(false)
            await runGitConfigureCommands()
            loadingProgress = 100
            adventure = new Adventure((_) => {
                // The next event was entered!
                adventure = adventure
                console.log("The next event was entered:", adventure.state)
            })
            adventure.enterNextEvent()
        })
    })

    async function runGitConfigureCommands() {
        let backgroundTerminal = shell.getTerminal(0)
        // A prompt that doesn't appear in normal output (like "# " would).
        await backgroundTerminal.setPrompt("omg-background$ ")
        await backgroundTerminal.run("export GIT_PAGER=cat PAGER=cat")
        await backgroundTerminal.run(`mkdir -p ${LEVEL_ROOT}/bin`)
        await writeFile(backgroundTerminal, "~/.gitconfig", gitconfig)
        await writeFile(backgroundTerminal, `${LEVEL_ROOT}/profile`, PROFILE)

        let foregroundTerminal = shell.getTerminal(1)
        // The size of the player's terminal is set from the background
        // terminal, so the player doesn't see a command for it.
        foregroundTerminal.onResize((cols, rows) => {
            backgroundTerminal
                .run(`stty -F /dev/ttyS1 rows ${rows} cols ${cols}`)
                .catch((e) => console.error(e))
        })
        await foregroundTerminal.send(`. ${LEVEL_ROOT}/profile && clear\n`)
    }

    function decisionMade(event: CustomEvent) {
        if (adventure.state instanceof Decision) {
            adventure.state.choose(event.detail)
            adventure = adventure
        } else {
            throw new Error("decisionMade called when not in a decision state")
        }
    }

    // The terminal font grows with the interface: with the window, and with
    // the zoom the player chose (zoom.ts).
    function updateTerminalSize() {
        for (let id of [0, 1, 2, 3]) {
            shell?.getTerminal(id).updateSize()
        }
    }
    $: ($zoom, updateTerminalSize())

    function keydown(e: KeyboardEvent) {}

    function toggleFullscreen() {
        const container = document.getElementById("container")
        if (container) {
            if (document.fullscreenElement) {
                document.exitFullscreen()
            } else {
                container.requestFullscreen()
            }
        }
    }
</script>

<div id="container">
    {#if loadingProgress < 100}
        <div id="progress">
            <p>{$t`Starting the virtual machine…`}</p>
            <div class="bar">
                <div style="width: {loadingProgress}%"></div>
            </div>
            <span>{Math.round(loadingProgress)} %</span>
        </div>
    {:else}
        <Menu
            {screen}
            on:navigate={(e) => {
                screen = e.detail
            }}
        />
        {#if screen === "levels"}
            <LevelSelect
                {chapters}
                on:openLevel={(e) => {
                    currentLevel = e.detail
                    screen = "level"
                }}
            />
        {:else if screen === "level" && currentLevel}
            {#key `${currentLevel.id()}#${restarts}`}
                <LevelView
                    level={currentLevel}
                    backgroundTerminal={shell.getTerminal(0)}
                    foregroundTerminal={shell.getTerminal(1)}
                    on:nextLevel={nextLevel}
                    on:restart={() => restarts++}
                />
            {/key}
        {:else if screen === "achievements"}
            <AchievementOverview {chapters} />
        {:else if adventure}
            {#if adventure.state instanceof Battle}
                <BattleSvelte
                    battle={adventure.state}
                    backgroundTerminal={shell.getTerminal(0)}
                    foregroundTerminal={shell.getTerminal(1)}
                />
            {:else if adventure.state instanceof Decision}
                <DecisionSvelte
                    message={adventure.state.message}
                    choices={adventure.state.choices}
                    deck={adventure.deck}
                    on:choice={decisionMade}
                />
            {:else if adventure.state instanceof Adventure}
                <Path {adventure} />
            {:else if adventure.state instanceof Win}
                <WinSvelte {adventure} />
            {/if}
        {:else}
            Starting game...
        {/if}
    {/if}
</div>

<svelte:window on:resize={updateTerminalSize} on:keydown={keydown} />

<style>
    :global(body) {
        background: var(--bg);
    }
    #container {
        width: 100vw;
        height: 100vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
    }
    #progress {
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        gap: 0.8em;
        color: var(--muted);
    }
    #progress p {
        font-size: 1.2em;
        font-weight: 600;
        color: var(--text);
        margin: 0;
    }
    .bar {
        width: 20em;
        height: 8px;
        background: var(--border);
        border-radius: 4px;
        overflow: hidden;
    }
    .bar div {
        height: 100%;
        background: var(--accent);
        transition: width 0.2s;
    }
    #progress span {
        font-variant-numeric: tabular-nums;
    }
</style>
