// Plays the [solution] of every level with a real Git, and checks that it
// unlocks the achievements listed in the level ("achievements = ..."). Uses
// the same LevelRunner and Repository code as the game, but runs the shell
// commands on this computer instead of in the VM.

import {describe, test, expect} from "vitest"
import {execSync} from "child_process"
import {mkdtempSync, copyFileSync, writeFileSync, appendFileSync} from "fs"
import {tmpdir} from "os"
import {join, resolve} from "path"

import {loadChapters, Level} from "../src/levels/level.ts"
import {LevelRunner, PROFILE} from "../src/levels/engine.ts"
import {Repository} from "../src/repository.ts"
import {
    AchievementTracker,
    getAchievements,
    type AchievementID,
} from "../src/achievements.ts"

// Implements the part of the shell's Terminal (src/shell.ts) that the game uses.
class NodeTerminal {
    cwd = "/"

    constructor(public env: Record<string, string>) {}

    async run(cmd: string): Promise<string> {
        let cd = cmd.match(/^cd (.*)$/)
        if (cd) {
            this.cwd = resolve(this.cwd, cd[1])
            return ""
        }
        let output = execSync(cmd, {
            cwd: this.cwd,
            env: this.env,
            shell: "/bin/sh",
            encoding: "utf-8",
            stdio: ["ignore", "pipe", "pipe"],
        })
        return output.endsWith("\n") ? output.slice(0, -1) : output
    }
}

let home = mkdtempSync(join(tmpdir(), "omg-achievements-"))
copyFileSync("src/levels/gitconfig", join(home, ".gitconfig"))
let terminal = new NodeTerminal({
    PATH: process.env.PATH ?? "",
    HOME: home,
    GIT_EDITOR: "true",
    GIT_SEQUENCE_EDITOR: "true",
    LC_ALL: "C",
})

async function playLevel(level: Level): Promise<AchievementID[]> {
    let runner = new LevelRunner(level, terminal as any, "en")
    await runner.construct()

    let repos = runner
        .repoNames()
        .map((name) => new Repository(runner.repoPath(name), terminal as any))
    for (let repo of repos) {
        await repo.update()
    }

    let unlocked: AchievementID[] = []
    let tracker = new AchievementTracker()
    for (let [id, achievement] of Object.entries(getAchievements())) {
        tracker.add(achievement, 1, id)
    }

    // "omg_tick" lines split the solution into steps. After each step, the
    // game would check the level and the achievements.
    let steps = level.solution.split(/^omg_tick$/m)
    for (let step of steps) {
        let script = join(home, "step.sh")
        writeFileSync(
            script,
            `${PROFILE}\nomg_tick() { :; }\nset -e\ncd ${runner.repoPath("yours")}\n${step}\n`,
        )
        await terminal.run(`sh ${script} >/dev/null 2>&1`)
        await runner.check()

        let before = repos.map((r) => r.clone())
        for (let repo of repos) {
            await repo.update()
        }
        let others: [Repository, Repository][] = repos
            .slice(1)
            .map((r, i) => [before[i + 1], r])
        tracker.update(before[0], repos[0], others)
    }

    for (let progress of tracker.achievementProgresses) {
        if (progress.progress >= progress.target) {
            unlocked.push(progress.id)
        }
    }
    return unlocked
}

let levels = loadChapters("en")
    .flatMap((c) => c.levels)
    .filter((l) => l.solution !== "")

describe("level solutions unlock their achievements", () => {
    for (let level of levels) {
        test(level.id(), async () => {
            let unlocked = await playLevel(level)
            // To see which achievements a solution unlocks, set
            // SHOW_ACHIEVEMENTS to a file name.
            if (process.env.SHOW_ACHIEVEMENTS) {
                appendFileSync(
                    process.env.SHOW_ACHIEVEMENTS,
                    `${level.id()}: ${unlocked.join(" ")}\n`,
                )
            }
            for (let id of level.achievements) {
                expect(unlocked, `${id} in ${level.id()}`).toContain(id)
            }
        })
    }
})

describe("achievements", () => {
    test("every achievement is listed in a level", () => {
        let listed = levels.flatMap((l) => l.achievements)
        let sandboxOnly = ["OCTOPUS_MERGE", "COPY_FILE", "MOVE_FILE"]
        for (let id of Object.keys(getAchievements())) {
            if (!sandboxOnly.includes(id)) {
                expect(listed, id).toContain(id)
            }
        }
    })

    test("levels only list existing achievements", () => {
        let ids = Object.keys(getAchievements())
        for (let level of levels) {
            for (let id of level.achievements) {
                expect(ids, `${id} in ${level.id()}`).toContain(id)
            }
        }
    })
})

// Small levels to check that achievements are not unlocked by mistake.
function testLevel(text: string): Level {
    return new Level("test", "test", text, "en")
}

describe("achievements are not unlocked by similar commands", () => {
    test("a normal push is not a fetch or a force push", async () => {
        let unlocked = await playLevel(
            testLevel(`
[setup]
echo hi > file
git add file
git commit -m "First"

[setup friend]

[solution]
git push friend main
`),
        )
        expect(unlocked).toContain("PUSH")
        expect(unlocked).not.toContain("FETCH_OR_PULL")
        expect(unlocked).not.toContain("SAFE_FORCE_PUSH")
    })

    test("a stash is not a merge or a reset", async () => {
        let unlocked = await playLevel(
            testLevel(`
[setup]
echo hi > file
git add file
git commit -m "First"
echo changed > file

[solution]
git stash
`),
        )
        expect(unlocked).toContain("STASH")
        expect(unlocked).not.toContain("MERGE")
        expect(unlocked).not.toContain("RESET")
    })

    test("unstaging a file is not restoring it from a commit", async () => {
        let unlocked = await playLevel(
            testLevel(`
[setup]
echo hi > file
git add file
git commit -m "First"
echo changed > file
git add file

[solution]
git restore --staged file
`),
        )
        expect(unlocked).not.toContain("RESTORE_FROM_COMMIT")
    })
})
