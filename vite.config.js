import {defineConfig} from "vite"
import {svelte} from "@sveltejs/vite-plugin-svelte"
import checker from "vite-plugin-checker"

export default defineConfig({
    plugins: [
        checker({typescript: true}),
        svelte(),
    ],
    test: {
        // The tests run real Git commands, which can take a while.
        testTimeout: 120000,
    },
})
