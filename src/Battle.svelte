<script lang="ts">
    import {onMount} from "svelte"

    import TerminalSvelte from "./Terminal.svelte"
    import Splitter from "./Splitter.svelte"

    // The player can drag the width of the right column.
    let rightWidth: number | null = null
    let screenDiv: HTMLDivElement
    import StateIndicator from "./StateIndicator.svelte"
    import Achievements from "./Achievements.svelte"
    import RepositorySvelte from "./Repository.svelte"
    import RepoAdder from "./RepoAdder.svelte"
    import Win from "./Win.svelte"

    import {Terminal} from "./shell.ts"
    import {Repository} from "./repository.ts"
    import {
        AchievementTracker,
        Achievement,
        getCardCatalogs,
    } from "./achievements.ts"

    import {
        Battle,
        SideEffect,
        CommandSideEffect,
        SyncGameToDiskSideEffect,
        BattleUpdatedSideEffect,
        RequirePlaceholderState,
    } from "./cards.ts"

    export let battle: Battle

    export let backgroundTerminal: Terminal
    export let foregroundTerminal: Terminal

    let repos: Repository[] = []
    let showDiploma = false

    let achievementTracker =
        AchievementTracker.withAllAchievements(achievementCompleted, false)

    let refreshing = false

    let points = 0

    function achievementCompleted(achievement: Achievement) {
        //updateAchievementVisibility()
        //popup(`🏆 You completed an achievement: ${achievement.description}`)
    }

    onMount(async () => {
        repos = []

        const repoPath = "/tmp/default"
        await addRepo(repoPath)

        //const remoteRepoPath = "/tmp/hub"
        //await addRepo(remoteRepoPath, true)

        await backgroundTerminal.script([
            `cd ${repoPath}`,
            "git init",

            //"echo hi > fu",
            //"git add .",
            //"git commit -m 'Initial commit'",

            //`git remote add origin ${remoteRepoPath}`,
            //"git push -u origin main",

            //"git config --global protocol.file.allow always",
            //`cd ${remoteRepoPath}`,
            //"git init",
            //"echo hehe > bar",
            //"git add .",
            //"git commit -m 'Initial commit in submodule'",
            //`cd ${repoPath}`,
            //`git submodule add ${remoteRepoPath}`,
            //"git add .",
            //"git commit -m 'Add submodule'",
        ])

        //await addRepo(remoteRepoPath + "/.git/modules/remote", true)

        repos = repos

        foregroundTerminal.send(`cd ${repoPath}\n`)
        foregroundTerminal.onUserCommand(() => {
            updateACoupleOfTimes()
        })

        await update()
        battle.onSideEffect(realizeEffect)

        // TODO: Not actually hidden anymore.
        battle.onHiddenCommand(runCommand)

        //await battle.devSetup()
    })

    async function update() {
        let beforeRepo = repos[0].clone()

        for (let repo of repos) {
            await repo.update()
        }

        repos = repos
        updateAchievements(beforeRepo)
        refreshing = false
    }

    function updateAchievements(beforeRepo: Repository) {
        let pointsBefore = achievementTracker.getPoints()
        achievementTracker.update(beforeRepo, repos[0])
        achievementTracker = achievementTracker
        points = achievementTracker.getPoints()

        let pointsAdded = points - pointsBefore

        updateAchievementVisibility()

        alertNewAchievements(pointsAdded)
    }

    function alertNewAchievements(pointsAdded: number) {
        for (let catalog of getCardCatalogs()) {
            if (points >= catalog.cost && points - pointsAdded < catalog.cost) {
                //popup(`📔 You unlocked a new catalog: ${catalog.name}`)
            }
        }
    }

    function updateAchievementVisibility() {
        for (let progress of achievementTracker.achievementProgresses) {
            let possible = true
            let availableCardIDs: string[] = []
            for (let catalog of getCardCatalogs()) {
                if (points >= catalog.cost) {
                    availableCardIDs = availableCardIDs.concat(catalog.cards)
                }
            }
            for (let card of progress.achievement.requiredCards) {
                if (!availableCardIDs.includes(card)) {
                    possible = false
                }
            }
            if (possible) {
                progress.visible = true
            }
        }
    }

    function updateACoupleOfTimes() {
        refreshing = true
        setTimeout(async () => {
            await update()
        }, 500)
    }

    async function realizeEffect(effect: SideEffect) {
        if (effect instanceof CommandSideEffect) {
            backgroundTerminal.send(effect.command + "\n")
            updateACoupleOfTimes()
        } else if (effect instanceof SyncGameToDiskSideEffect) {
            updateACoupleOfTimes()
        } else if (effect instanceof BattleUpdatedSideEffect) {
            battle = battle
        } else {
            throw new Error("Unknown sideeffect type")
        }
        battle = battle
    }

    async function runCommand(
        command: string,
    ): Promise<{output: string; exit_code: number}> {
        console.log(`Running command: ${command}`)
        foregroundTerminal.send(command + "\n")
        //let result = await shell.run_with_exit_code(command)
        //console.log(`Command output: ${result.output}`)
        updateACoupleOfTimes()
        // The command runs in the terminal, its output is not read here.
        return {output: "", exit_code: 0}
    }

    function textEntered(e: CustomEvent) {
        if (battle.state instanceof RequirePlaceholderState) {
            battle.state.resolveNext(e.detail)
            battle = battle
        }
    }

    async function addRepo(path: string, bare = false, init = true) {
        console.log(`creating repo at ${path}`)
        await backgroundTerminal.script([
            //`rm -rf ${path}`,
            `mkdir -p ${path}`,
        ])

        if (init) {
            await backgroundTerminal.run(`cd ${path}`)
            if (bare) {
                await backgroundTerminal.run("git init --bare")
            } else {
                await backgroundTerminal.run("git init")
            }
        }

        repos.push(new Repository(path, backgroundTerminal, bare))
        repos = repos
        updateACoupleOfTimes()
    }

    function addRepoEvent(e: CustomEvent) {
        let path = e.detail.path
        let bare = e.detail.bare
        let init = e.detail.init
        addRepo(path, bare, init)
    }

    function deleteRepo(e: CustomEvent) {
        repos = repos.filter((r) => r !== e.detail)
        repos = repos
    }

    async function edited(e: CustomEvent, repo: Repository) {
        console.log({e, repo})
        let fileName = repo.path + "/" + e.detail.name
        let content = e.detail.content
        await backgroundTerminal.putFile(fileName, content.split("\n"))
        updateACoupleOfTimes()
    }
</script>

<div id="state">
    <StateIndicator {battle} on:textEntered={textEntered} />
</div>

{#if showDiploma}
    <Win
        on:closeDiploma={() => {
            showDiploma = false
        }}
    />
{/if}

<div
    id="grid"
    style:grid-template-columns="1fr 6px {rightWidth === null
        ? 'min(30em, 45vw)'
        : rightWidth + 'px'}"
>
    <div id="repos">
        {#each repos as repo}
            <RepositorySvelte
                {repo}
                on:deleteRepo={deleteRepo}
                on:edited={(e) => edited(e, repo)}
                on:swapDir={(e) => {
                    foregroundTerminal.send(`cd ${e.detail}\n`)
                }}
                on:clickNode={(e) => {
                    foregroundTerminal.send(e.detail)
                }}
            />
        {/each}
        <RepoAdder on:addRepo={addRepoEvent} />
        {#if refreshing}
            <div id="refreshing">Refreshing...</div>
        {/if}
    </div>
    <Splitter
        bind:size={rightWidth}
        sign={-1}
        min={320}
        max={Math.max(window.innerWidth - 300, 320)}
        measure={() => screenDiv.offsetWidth}
        storageKey="omg.layout.gameRightWidth"
    />
    <div id="log">
        <Achievements
            tracker={achievementTracker}
            on:showDiploma={() => {
                showDiploma = true
            }}
        />
    </div>
    <div id="screen" bind:this={screenDiv}>
        <TerminalSvelte terminal={foregroundTerminal} />
    </div>
</div>

<style>
    :root {
        --term-width: 730px;
        --term-height: 305px;
    }

    #grid {
        flex: 1;
        display: grid;
        grid-template-rows: 1fr 1.4fr;
        grid-template-areas:
            "repos vsplit log"
            "repos vsplit screen";
        background: var(--bg);
        overflow: hidden;
    }
    #grid > :global(.splitter) {
        grid-area: vsplit;
    }

    #state {
        position: absolute;
        left: 50%;
        transform: translateX(-50%);
        bottom: 14.3em;
        z-index: 999;
    }

    #screen {
        grid-area: screen;
        font-family: var(--code-font);
        background: var(--terminal);
        padding: 8px;
    }
    #screen :global(.xterm-viewport),
    #screen :global(.xterm-screen),
    #screen :global(.xterm-rows) {
        background-color: var(--terminal) !important;
    }

    #repos {
        grid-area: repos;
        display: flex;
        gap: 2px;
        flex-direction: column;
        overflow: hidden;
        background: var(--border);
    }

    #log,
    #screen {
        flex: 1;
        overflow: auto;
    }

    #refreshing {
        position: absolute;
        left: 1em;
        bottom: 1em;
        padding: 1em;
        border-radius: 10px;
        background: var(--surface);
        border: 1px solid var(--border);
        box-shadow: var(--shadow-sm);
        color: var(--muted);
    }
</style>
