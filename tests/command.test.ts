import {describe, expect, it} from "vitest"
import {Command} from "../src/cards.ts"

function fill(template: string, ...values: string[]): string {
    let command = new Command(template)
    for (let value of values) {
        command.placeholders[0].resolve(value)
    }
    return command.template
}

describe("Command", () => {
    it("fills the placeholders in order", () => {
        expect(fill("git worktree add ../STRING REF", "hotfix", "main")).toBe(
            "git worktree add ../hotfix main",
        )
    })

    it("doesn't take a word in a value for the next placeholder", () => {
        expect(fill("git worktree add ../STRING REF", "REFACTOR", "main")).toBe(
            "git worktree add ../REFACTOR main",
        )
    })

    it("quotes values for the shell", () => {
        expect(fill("git commit -m 'STRING'", "don't")).toBe(
            "git commit -m 'don'\\''t'",
        )
    })
})
