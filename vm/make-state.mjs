// Boots the Linux VM in v86 (in Node, without a browser) and saves its state,
// so the game doesn't have to boot Linux in the browser. Run it after
// building the VM (see vm/build.sh):
//
//   node vm/make-state.mjs vm/out public/v86/initial-state.bin.zst
import {V86} from "v86"
import {readFileSync, writeFileSync} from "fs"
import {createRequire} from "module"
import {constants, zstdCompressSync} from "zlib"

const [imageDir, statePath] = process.argv.slice(2)
if (!imageDir || !statePath) {
    console.error("Usage: node vm/make-state.mjs <image dir> <state file>")
    process.exit(1)
}
const require = createRequire(import.meta.url)
const file = (path) => {
    let data = readFileSync(path)
    return {
        buffer: data.buffer.slice(
            data.byteOffset,
            data.byteOffset + data.length,
        ),
    }
}

// The same settings as in src/shell.ts, or the state doesn't fit.
const emulator = new V86({
    wasm_path: require.resolve("v86/build/v86.wasm"),
    memory_size: 256 * 1024 * 1024,
    vga_memory_size: 2 * 1024 * 1024,
    // Without ACPI, current kernels crash while setting up the interrupts.
    acpi: true,
    bios: file("public/v86/seabios.bin"),
    vga_bios: file("public/v86/vgabios.bin"),
    bzimage: file(`${imageDir}/bzImage`),
    initrd: file(`${imageDir}/rootfs.cpio.gz`),
    cmdline: "quiet",
    disable_mouse: true,
    disable_keyboard: true,
    disable_speaker: true,
    autostart: true,
    uart1: true,
    uart2: true,
    uart3: true,
})

// Waits until the shells of the game show their prompt: the background
// terminal (ttyS0) and the player's terminal (ttyS1).
const prompts = [0, 1].map(
    (id) =>
        new Promise((resolve) => {
            let output = ""
            emulator.add_listener(`serial${id}-output-byte`, (byte) => {
                output += String.fromCharCode(byte)
                if (output.endsWith("# ")) {
                    resolve()
                }
            })
        }),
)
const timeout = setTimeout(
    () => {
        console.error("The VM didn't show its prompts in time.")
        process.exit(1)
    },
    10 * 60 * 1000,
)

await Promise.all(prompts)
clearTimeout(timeout)
// Let the boot scripts finish.
await new Promise((resolve) => setTimeout(resolve, 5000))

let state = new Uint8Array(await emulator.save_state())
await emulator.destroy()
writeFileSync(
    statePath,
    zstdCompressSync(state, {
        params: {[constants.ZSTD_c_compressionLevel]: 19},
    }),
)
console.log(`Saved the state (${state.length} bytes) to ${statePath}.`)
process.exit(0)
