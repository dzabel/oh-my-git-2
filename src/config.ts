import {writable} from "svelte/store"

// Optional runtime configuration, served next to index.html. The container
// writes it at startup from its environment variables (see container/start.sh).
let config: Promise<Record<string, any>> | null = null

export function loadConfig(): Promise<Record<string, any>> {
    if (!config) {
        config = fetch("config.json", {cache: "no-store"})
            .then((response) => (response.ok ? response.json() : {}))
            .catch(() => ({}))
    }
    return config
}

// The developer mode shows all bonus levels and the diploma, for testing.
// It is switched on with GAME_DEV_MODE=true in the container, or with
// VITE_GAME_DEV_MODE=true for "npm run dev".
export const devMode = writable(false)

export async function initDevMode() {
    let config = await loadConfig()
    devMode.set(
        import.meta.env.VITE_GAME_DEV_MODE === "true" ||
            config.devMode === true,
    )
}
