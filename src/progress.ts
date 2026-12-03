import {msg} from "svelte-i18n-lingui"
import {Chapter} from "./levels/level.ts"
import {loadUnlocked} from "./achievements.ts"

const STORAGE_KEY = "omg.solved"

// How a level was solved: only with the terminal, or also with cards.
export type Solved = Record<string, "cli" | "cards">

export function loadSolved(): Solved {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}")
    } catch (_) {
        return {}
    }
}

export function saveSolved(levelID: string, usedCards: boolean) {
    let solved = loadSolved()
    // Solving a level without cards is the better badge, keep it.
    if (solved[levelID] !== "cli") {
        solved[levelID] = usedCards ? "cards" : "cli"
    }
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(solved))
    } catch (_) {
        // Storage might be unavailable (private mode), that's fine.
    }
}

// A chapter is mastered when all levels are solved, and all achievements
// that its levels teach are unlocked.
export function isMastered(chapter: Chapter): boolean {
    let solved = loadSolved()
    let unlocked = loadUnlocked()
    // Levels without a solution (like in the sandbox chapter) have no goals.
    let levels = chapter.levels.filter((level) => level.solution !== "")
    return (
        levels.length > 0 &&
        levels.every(
            (level) =>
                solved[level.id()] !== undefined &&
                level.achievements.every((a) => unlocked.includes(a)),
        )
    )
}

export const chapterNames: Record<string, string> = {
    intro: msg`Introduction`,
    files: msg`Files`,
    branches: msg`Branches`,
    merge: msg`Merging`,
    index: msg`The index`,
    remotes: msg`Remotes`,
    "changing-the-past": msg`Changing the past`,
    "shit-happens": msg`Shit happens`,
    workflows: msg`Workflows`,
    bisect: msg`Bisect`,
    stash: msg`Stash`,
    tags: msg`Tags`,
    sandbox: msg`Sandbox`,
}
