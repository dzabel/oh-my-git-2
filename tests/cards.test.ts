import {describe, expect, test} from "vitest"
import {Command} from "../src/cards.ts"

// Fills in the placeholders of a card's command, like the player does.
function fill(template: string, ...values: string[]): string {
    let command = new Command(template)
    for (let value of values) {
        command.placeholders[0].resolve(value)
    }
    return command.template
}

describe("card values are quoted for the shell", () => {
    test("simple values stay as they are", () => {
        expect(fill("git branch STRING", "feature")).toBe("git branch feature")
        expect(fill("git commit -m 'STRING'", "Fix")).toBe(
            "git commit -m 'Fix'",
        )
        expect(fill("mv FILE STRING", "a.txt", "b.txt")).toBe("mv a.txt b.txt")
    })

    test("an apostrophe doesn't break the command", () => {
        expect(fill("git commit -m 'STRING'", "don't panic")).toBe(
            "git commit -m 'don'\\''t panic'",
        )
    })

    test("$ is not a replacement pattern and not expanded", () => {
        expect(fill("git branch STRING", "a$&b")).toBe("git branch 'a$&b'")
    })

    test("a card for a whole command is not quoted", () => {
        expect(fill("STRING", "git log --oneline")).toBe("git log --oneline")
    })
})
