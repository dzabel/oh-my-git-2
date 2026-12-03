/// <reference types="vite/client" />

// Levels are text files in the levels/ directory. The format is the same as
// in the original Oh My Git!: a few "key = value" lines, and [sections] with
// Markdown-ish text or shell scripts. Translations use a ":de" suffix, like
// "title:de = ..." or "[description:de]".

const levelFiles = import.meta.glob("/levels/**/*", {
    query: "?raw",
    import: "default",
    eager: true,
}) as Record<string, string>

export class LevelRepo {
    setup = ""
    actions = ""
    // Goal description => shell commands that exit with 0 when it is met.
    goals: [string, string][] = []

    constructor(public name: string) {}
}

export class Level {
    title: string
    description: string[] // The first entry is the description, the rest are tips.
    cli: string
    congrats: string
    cards: string[]
    achievements: string[]
    solution: string
    repos: Record<string, LevelRepo> = {}

    constructor(
        public chapter: string,
        public slug: string,
        text: string,
        lang: string,
    ) {
        let config = parse(text)

        this.title = localized(config, "title", lang, slug)
        this.description = localized(config, "description", lang, "")
            .split("---")
            .map((part) => part.trim())
        this.cli = localized(config, "cli", lang, "")
        this.congrats = localized(config, "congrats", lang, "")
        this.cards = words(config["cards"])
        this.achievements = words(config["achievements"])
        this.solution = config["solution"] ?? ""

        for (let key of Object.keys(config)) {
            let [section, repoName] = key.split(" ")
            if (!["setup", "win", "actions"].includes(section)) {
                continue
            }
            let repo = this.repo(repoName ?? "yours")
            if (section === "setup") {
                repo.setup = config[key]
            } else if (section === "actions") {
                repo.actions = config[key]
            } else {
                repo.goals = parseGoals(config[key], lang)
            }
        }
    }

    id(): string {
        return `${this.chapter}/${this.slug}`
    }

    repo(name: string): LevelRepo {
        if (!this.repos[name]) {
            this.repos[name] = new LevelRepo(name)
        }
        return this.repos[name]
    }
}

export class Chapter {
    constructor(
        public slug: string,
        public levels: Level[],
    ) {}
}

// Same logic as helpers.parse() in the original game.
export function parse(text: string): Record<string, string> {
    let result: Record<string, string> = {}
    let currentSection: string | null = null

    for (let line of text.split("\n")) {
        // Skip comments.
        if (line.startsWith(";")) {
            continue
        }

        // Parse a [section name].
        let m = line.match(/^\[(.*)\]$/)
        if (m) {
            currentSection = m[1]
            result[currentSection] = ""
            continue
        }

        // Parse a key = value assignment.
        m = line.match(/^([a-z ]+(:[a-z]+)? *)=(.*)$/)
        if (m) {
            result[m[1].trim()] = m[3].trim()
            continue
        }

        // Otherwise, the line belongs to the current section.
        if (currentSection !== null) {
            result[currentSection] += line + "\n"
        }
    }

    for (let key in result) {
        result[key] = result[key].trim()
    }
    return result
}

// A [win] section contains goals: a line "# Description" (optionally followed
// by "#de: Beschreibung"), then the commands that check it.
export function parseGoals(text: string, lang: string): [string, string][] {
    let goals: [string, string][] = []
    let description = "Complete the goal of this level"
    let translated = description
    let commands = ""

    function finishGoal() {
        if (commands.trim() !== "") {
            goals.push([translated, commands])
        }
        commands = ""
    }

    for (let line of text.split("\n")) {
        if (line.startsWith("#")) {
            let m = line.match(/^#([a-z]{2}):(.*)$/)
            if (m) {
                if (m[1] === lang) {
                    translated = m[2].trim()
                }
            } else {
                finishGoal()
                description = line.substring(1).trim()
                translated = description
            }
        } else {
            commands += line + "\n"
        }
    }
    finishGoal()
    return goals
}

function localized(
    config: Record<string, string>,
    key: string,
    lang: string,
    fallback: string,
): string {
    return config[`${key}:${lang}`] ?? config[key] ?? fallback
}

function words(value: string | undefined): string[] {
    return (value ?? "").split(" ").filter((w) => w !== "")
}

function file(path: string): string {
    let text = levelFiles[`/levels/${path}`]
    if (text === undefined) {
        throw new Error(`Level file ${path} not found.`)
    }
    return text
}

// All chapters and levels, in the order of the "sequence" files.
export function loadChapters(lang: string): Chapter[] {
    return words(file("sequence").replace(/\n/g, " ")).map((chapter) => {
        let slugs = words(file(`${chapter}/sequence`).replace(/\n/g, " "))
        return new Chapter(
            chapter,
            slugs.map(
                (slug) =>
                    new Level(chapter, slug, file(`${chapter}/${slug}`), lang),
            ),
        )
    })
}
