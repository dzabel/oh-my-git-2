import {writable} from "svelte/store"
import {locale} from "svelte-i18n-lingui"
import languages from "../languages.ts"
import {loadConfig} from "./config.ts"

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

// The container can set a default language in the runtime configuration.
async function configuredLanguage(): Promise<string | null> {
    let config = await loadConfig()
    return supported(config.language)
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
