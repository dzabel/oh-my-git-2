import {writable, get} from "svelte/store"

// The size of the interface, which the player can change with A− and A+.
// It's a factor for the base font size in app.css, which already grows with
// the window. Everything that is sized in em or rem grows with it.

const STEPS = [0.8, 0.9, 1, 1.1, 1.25, 1.4]

function load(): number {
    try {
        let saved = parseFloat(localStorage.getItem("omg.zoom") ?? "")
        if (STEPS.includes(saved)) {
            return saved
        }
    } catch (_) {}
    return 1
}

export const zoom = writable(load())

zoom.subscribe((value) => {
    document.documentElement.style.setProperty("--zoom", String(value))
    try {
        localStorage.setItem("omg.zoom", String(value))
    } catch (_) {}
})

export function canZoom(value: number, direction: number): boolean {
    let index = STEPS.indexOf(value) + direction
    return index >= 0 && index < STEPS.length
}

export function changeZoom(direction: number) {
    let value = get(zoom)
    if (canZoom(value, direction)) {
        zoom.set(STEPS[STEPS.indexOf(value) + direction])
    }
}
