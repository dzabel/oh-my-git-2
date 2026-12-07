import {describe, expect, test} from "vitest"
import {loadChapters} from "../src/levels/level.ts"
import {missingForBonus, Solved} from "../src/progress.ts"
import {bonusAchievements} from "../src/achievements.ts"

describe("bonus levels", () => {
    let chapters = loadChapters("en")
    let regular = chapters
        .filter((c) => !c.bonus && c.slug !== "sandbox")
        .flatMap((c) => c.levels)

    test("bonus achievements are the ones that only bonus levels teach", () => {
        let taught = (bonus: boolean) =>
            chapters
                .filter((c) => c.bonus === bonus)
                .flatMap((c) => c.levels)
                .flatMap((l) => l.achievements)
        let onlyBonus = taught(true).filter((a) => !taught(false).includes(a))
        expect([...new Set(onlyBonus)].sort()).toEqual(
            [...bonusAchievements].sort(),
        )
    })

    test("the bonus chapters come last", () => {
        let first = chapters.findIndex((c) => c.bonus)
        expect(first).toBeGreaterThan(0)
        expect(chapters.slice(first).every((c) => c.bonus)).toBe(true)
    })

    test("all regular levels count, but not the sandbox and the bonus", () => {
        expect(missingForBonus(chapters, {})).toBe(regular.length)
    })

    test("levels solved with and without cards count", () => {
        let solved: Solved = {}
        regular.forEach((level, i) => {
            solved[level.id()] = i % 2 === 0 ? "cli" : "cards"
        })
        expect(missingForBonus(chapters, solved)).toBe(0)
        delete solved[regular[0].id()]
        expect(missingForBonus(chapters, solved)).toBe(1)
    })
})
