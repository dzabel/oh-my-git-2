import {msg} from "svelte-i18n-lingui"
import {Chapter} from "./levels/level.ts"
import {loadUnlocked} from "./achievements.ts"

const STORAGE_KEY = "omg.solved"
const BONUS_KEY = "omg.bonus"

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

// How many levels with goals (not in the sandbox or in bonus chapters) are
// not solved yet.
export function missingForBonus(chapters: Chapter[], solved: Solved): number {
    return chapters
        .filter((chapter) => !chapter.bonus)
        .flatMap((chapter) => chapter.levels)
        .filter((level) => level.solution !== "")
        .filter((level) => solved[level.id()] === undefined).length
}

// The bonus chapters are unlocked when all other levels are solved. They stay
// unlocked, even when new levels are added later. The developer mode shows
// them without unlocking them, for testing.
export function isBonusUnlocked(
    chapters: Chapter[],
    devMode: boolean,
): boolean {
    if (devMode) {
        return true
    }
    try {
        if (localStorage.getItem(BONUS_KEY) === "unlocked") {
            return true
        }
        if (missingForBonus(chapters, loadSolved()) === 0) {
            localStorage.setItem(BONUS_KEY, "unlocked")
            return true
        }
    } catch (_) {
        // Storage might be unavailable (private mode), that's fine.
        return missingForBonus(chapters, loadSolved()) === 0
    }
    return false
}

// Like isBonusUnlocked, but without the chapters: only true when the bonus
// levels were unlocked before.
export function wasBonusUnlocked(devMode: boolean): boolean {
    try {
        return devMode || localStorage.getItem(BONUS_KEY) === "unlocked"
    } catch (_) {
        return devMode
    }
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
    detective: msg`Detective work`,
    "history-surgery": msg`History surgery`,
    "pro-tools": msg`Pro tools`,
    bonus: msg`⭐ Bonus`,
}
