import {writable} from "svelte/store"
import {locale} from "svelte-i18n-lingui"
import languages from "../languages.ts"

const STORAGE_KEY = "omg.language"

const catalogs: Record<string, () => Promise<{messages: any}>> = {
    en: () => import("./locales/en.ts"),
    de: () => import("./locales/de.ts"),
}

// The currently active language, e.g. "en" or "de".
export const language = writable<string>("en")

function supported(lang: string | null | undefined): string | null {
    if (!lang) {
        return null
    }
    let short = lang.toLowerCase().split(/[-_]/)[0]
    return languages.includes(short) ? short : null
}

// Optional runtime configuration, served next to index.html. The container
// writes it at startup, so operators can set a default language.
async function configuredLanguage(): Promise<string | null> {
    try {
        let response = await fetch("config.json", {cache: "no-store"})
        if (!response.ok) {
            return null
        }
        let config = await response.json()
        return supported(config.language)
    } catch (_) {
        return null
    }
}

function storedLanguage(): string | null {
    try {
        return supported(localStorage.getItem(STORAGE_KEY))
    } catch (_) {
        return null
    }
}

// Order: the player's own choice, then the operator's default, then the
// browser language, then English.
export async function detectLanguage(): Promise<string> {
    return (
        storedLanguage() ??
        (await configuredLanguage()) ??
        supported(navigator.language) ??
        "en"
    )
}

export async function setLanguage(lang: string, remember = true) {
    let chosen = supported(lang) ?? "en"
    let {messages} = await catalogs[chosen]()
    locale.set(chosen, messages)
    language.set(chosen)
    document.documentElement.lang = chosen
    if (remember) {
        try {
            localStorage.setItem(STORAGE_KEY, chosen)
        } catch (_) {
            // Storage might be unavailable (private mode), that's fine.
        }
    }
}

export async function initLanguage() {
    await setLanguage(await detectLanguage(), false)
}
