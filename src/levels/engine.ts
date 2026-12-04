import type {Terminal} from "linux-browser-shell"
import {Level} from "./level.ts"
import {decodeUTF8} from "../repository.ts"

export const LEVEL_ROOT = "/tmp/level"

// Writes a file in the VM. The content is sent base64-encoded and in small
// chunks: the serial terminal can't handle very long lines, and output that
// contains the prompt would confuse Terminal.run().
export async function writeFile(
    terminal: Terminal,
    path: string,
    text: string,
) {
    let bytes = new TextEncoder().encode(text)
    let binary = ""
    for (let byte of bytes) {
        binary += String.fromCharCode(byte)
    }
    let encoded = btoa(binary)

    await terminal.run(`rm -f ${path}.b64`)
    for (let i = 0; i < encoded.length; i += 512) {
        let chunk = encoded.substring(i, i + 512)
        await terminal.run(`echo ${chunk} >> ${path}.b64`)
    }
    await terminal.run(`base64 -d < ${path}.b64 > ${path} && rm ${path}.b64`)
}

// Shell code that is loaded into the player's terminal. The git() function
// logs every Git command, so levels (and achievements) can check which
// commands were used, like the original game did.
export const PROFILE = `
export PATH=${LEVEL_ROOT}/bin:$PATH
export GIT_MERGE_AUTOEDIT=no
git() {
    { echo "git $*" >> "$(command git rev-parse --git-dir 2>/dev/null || echo /dev/null)/omg-commands"; } 2>/dev/null || true
    command git "$@"
}
# The prompt shows the folder and the current branch, like "yours (main) $".
# It uses "command git", so it isn't logged as a command of the player.
omg_branch() {
    local b
    b=$(command git branch --show-current 2>/dev/null) && [ -n "$b" ] && printf " (%s)" "$b"
}
PS1='\\[\\033[36m\\]\\W\\[\\033[33m\\]$(omg_branch)\\[\\033[0m\\] $ '
`

export class LevelRunner {
    constructor(
        public level: Level,
        public terminal: Terminal,
        public lang: string,
    ) {}

    // The player's repository "yours" comes first.
    repoNames(): string[] {
        this.level.repo("yours") // Every level has it, even without a setup.
        let names = Object.keys(this.level.repos).filter((n) => n !== "yours")
        return ["yours", ...names]
    }

    repoPath(name: string): string {
        return `${LEVEL_ROOT}/repos/${name}`
    }

    header(): string {
        return [
            `export OMG_LANG=${this.lang}`,
            `export PATH=${LEVEL_ROOT}/bin:$PATH`,
        ].join("\n")
    }

    // Creates the repositories of the level and runs the [setup] sections.
    async construct() {
        let lines = [
            this.header(),
            `rm -rf ${LEVEL_ROOT}/repos ${LEVEL_ROOT}/hints`,
            `mkdir -p ${LEVEL_ROOT}/bin ${LEVEL_ROOT}/repos`,
            // Messages from characters in the level, shown by the game.
            `printf '#!/bin/sh\\necho "$*" >> ${LEVEL_ROOT}/hints\\n' > ${LEVEL_ROOT}/bin/hint`,
            `chmod +x ${LEVEL_ROOT}/bin/hint`,
        ]
        for (let name of this.repoNames()) {
            lines.push(`mkdir ${this.repoPath(name)}`)
            lines.push(`cd ${this.repoPath(name)}`)
            lines.push("git init -q")
            lines.push("git symbolic-ref HEAD refs/heads/main")
            for (let other of this.repoNames()) {
                if (other !== name) {
                    lines.push(
                        `git remote add ${other} ${this.repoPath(other)}`,
                    )
                }
            }
        }
        for (let name of this.repoNames()) {
            lines.push(`cd ${this.repoPath(name)}`)
            lines.push(`( ${this.level.repos[name].setup}\n) || true`)
        }
        await this.runScript("setup", lines)
    }

    // Runs the [actions] of all repositories and checks all goals. Returns
    // the descriptions of the goals, and whether they are met.
    async check(): Promise<[string, boolean][]> {
        let goals: [string, string, string][] = []
        let lines = [this.header()]

        for (let name of this.repoNames()) {
            let repo = this.level.repos[name]
            if (repo.actions !== "") {
                lines.push(
                    `( cd ${this.repoPath(name)} && actions() { ${repo.actions}\n}; actions ) >/dev/null 2>&1`,
                )
            }
            for (let [description, commands] of repo.goals) {
                goals.push([name, description, commands])
            }
        }
        for (let [i, [name, _, commands]] of goals.entries()) {
            lines.push(
                `( cd ${this.repoPath(name)} && win() { ${commands}\n}; win ) >/dev/null 2>&1 && echo "OMG-GOAL ${i} yes" || echo "OMG-GOAL ${i} no"`,
            )
        }

        let output = await this.runScript("check", lines)
        return goals.map(([_, description], i) => [
            description,
            output.includes(`OMG-GOAL ${i} yes`),
        ])
    }

    // Messages that the level's characters sent with the "hint" command.
    async hints(): Promise<string[]> {
        let output = await this.terminal.run(
            `cat ${LEVEL_ROOT}/hints 2>/dev/null; rm -f ${LEVEL_ROOT}/hints`,
        )
        return decodeUTF8(output)
            .split("\n")
            .filter((line) => line.trim() !== "")
    }

    async runScript(name: string, lines: string[]): Promise<string> {
        let path = `${LEVEL_ROOT}/${name}.sh`
        await this.terminal.run(`mkdir -p ${LEVEL_ROOT}`)
        await writeFile(this.terminal, path, lines.join("\n") + "\n")
        return await this.terminal.run(`sh ${path} 2>&1 || true`)
    }
}
