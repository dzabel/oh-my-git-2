import {defineConfig} from "vite"
import {svelte} from "@sveltejs/vite-plugin-svelte"
import legacy from "@rollup/plugin-legacy"
import checker from "vite-plugin-checker"

export default defineConfig({
    plugins: [
        legacy({
            "./public/v86/libv86.js": "V86Starter",
            "./public/v86/screen.js": "ScreenAdapter",
        }),
        checker({typescript: true}),
        svelte(),
    ],
    test: {
        // The tests run real Git commands, which can take a while.
        testTimeout: 120000,
    },
})
