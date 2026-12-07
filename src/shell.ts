// A Linux VM in the browser (v86), with terminals on its serial ports.
//
// This replaces the package linux-browser-shell, which isn't maintained
// anymore and bundled old copies of v86 and xterm. The API is the same, so
// the game didn't need to change.
import {V86} from "v86"
import wasmUrl from "v86/build/v86.wasm?url"
import {Terminal as XTerm} from "@xterm/xterm"
import {FitAddon} from "@xterm/addon-fit"
import "@xterm/xterm/css/xterm.css"
import {Mutex} from "async-mutex"

export class Terminal {
    private prompt = "# "
    private mutex = new Mutex()
    private mutex2 = new Mutex()
    private onUserCommandCallback = () => {}
    private onResizeCallback = (_cols: number, _rows: number) => {}
    private resizeTimer?: ReturnType<typeof setTimeout>
    private xterm?: XTerm
    private fit = () => {}

    // Output of the VM, one byte at a time.
    private byteCallback = (byte: number) => {
        this.xterm?.write(new Uint8Array([byte]))
    }

    constructor(
        private id: number,
        private emulator: V86,
        private options: {font?: string},
    ) {}

    // The v86 event for the output of this terminal's serial port.
    private get outputEvent() {
        return `serial${this.id}-output-byte` as "serial0-output-byte"
    }

    attach(div: HTMLElement) {
        if (div.childElementCount > 0) {
            throw new Error("Can only attach to an empty div.")
        }

        this.xterm = new XTerm({
            fontFamily: this.options.font || "monospace",
            fontSize: this.fontSize(),
            theme: {
                background: "#0f172a",
                foreground: "#e2e8f0",
                cursor: "#e2e8f0",
                selectionBackground: "#334155",
            },
        })
        const fitAddon = new FitAddon()
        this.xterm.loadAddon(fitAddon)
        this.xterm.open(div)
        this.xterm.onData((s: string) => {
            this.send(s)
            if (s === "\r") {
                this.onUserCommandCallback()
            }
        })
        this.emulator.add_listener(this.outputEvent, this.byteCallback)
        this.fit = () => {
            if (this.xterm && this.xterm.options.fontSize !== this.fontSize()) {
                this.xterm.options.fontSize = this.fontSize()
            }
            fitAddon.fit()
        }
        new ResizeObserver(() => {
            this.fit()
            // Tell the VM the new size a bit later, not while dragging.
            clearTimeout(this.resizeTimer)
            this.resizeTimer = setTimeout(() => {
                if (this.xterm && this.xterm.cols > 0 && this.xterm.rows > 0) {
                    this.onResizeCallback(this.xterm.cols, this.xterm.rows)
                }
            }, 200)
        }).observe(div)
    }

    // The font size follows the size of the interface (see zoom.ts): 14px
    // at a base font size of 16px.
    private fontSize(): number {
        let base = parseFloat(
            getComputedStyle(document.documentElement).fontSize,
        )
        return Math.round((base || 16) * 0.875)
    }

    // Adapts the terminal to a new size of the interface.
    updateSize() {
        this.fit()
    }

    // Sends text to the VM, as if it was typed.
    async send(chars: string): Promise<void> {
        this.emulator.serial_send_bytes(
            this.id,
            new TextEncoder().encode(chars),
        )
    }

    // Calls the listener with every character the VM prints, until the
    // listener returns true. Characters are single bytes (like in
    // linux-browser-shell), the game decodes UTF-8 itself.
    private listen(listener: (char: string) => boolean) {
        let callback = (byte: number) => {
            if (listener(String.fromCharCode(byte))) {
                this.emulator.remove_listener(this.outputEvent, callback)
            }
        }
        this.emulator.add_listener(this.outputEvent, callback)
    }

    waitFor(chars: string): Promise<void> {
        return new Promise((resolve) => {
            let output = ""
            this.listen((char) => {
                if (char !== "\r") {
                    output += char
                }
                if (output.endsWith(chars)) {
                    resolve()
                    return true
                }
                return false
            })
        })
    }

    async run(cmd: string): Promise<string> {
        await this.mutex2.acquire()
        let output = await this.runUnsafe(cmd)
        let exit_code = await this.runUnsafe("echo $?")
        this.mutex2.release()

        if (exit_code != "0") {
            throw new Error(
                `Command '${cmd}' exited with code '${exit_code}'. Output: '${output}'`,
            )
        }
        return output
    }

    async runUnsafe(
        cmd: string,
        skip_one_prompt = false,
        echo_on = true,
    ): Promise<string> {
        await this.mutex.acquire()
        return new Promise((resolve) => {
            let output = ""
            this.listen((char) => {
                if (char !== "\r") {
                    output += char
                }
                if (!output.endsWith(this.prompt)) {
                    return false
                }
                if (skip_one_prompt) {
                    skip_one_prompt = false
                    return false
                }

                // Remove the prompt, and the entered command.
                output = output.slice(0, -this.prompt.length)
                if (echo_on) {
                    // The output has one character per byte.
                    let echoLength = new TextEncoder().encode(cmd).length
                    output = output.slice(echoLength + 1)
                }
                if (output.endsWith("\n")) {
                    output = output.slice(0, -1)
                }

                resolve(output)
                this.mutex.release()
                return true
            })
            this.send(cmd + "\n")
        })
    }

    async setPrompt(prompt: string): Promise<void> {
        this.prompt = prompt
        await this.runUnsafe(`export PS1='${this.prompt}'`, true, true)
    }

    async cd(path: string): Promise<void> {
        await this.run(`cd ${path}`)
    }

    async script(cmds: string[]): Promise<void> {
        for (let cmd of cmds) {
            await this.run(cmd)
        }
    }

    async putFile(path: string, lines: string[]): Promise<void> {
        let escapedContent = lines.join("\n").replace(/'/g, "'\\''")
        await this.run(`echo -n '${escapedContent}' > ${path}`)
    }

    onUserCommand(callback: () => void) {
        this.onUserCommandCallback = callback
    }

    // Called with the number of columns and rows when the size changes.
    onResize(callback: (cols: number, rows: number) => void) {
        this.onResizeCallback = callback
    }

    focus(doFocus = true): void {
        if (doFocus) {
            this.xterm?.focus()
        } else {
            this.xterm?.blur()
        }
    }
}

export class LinuxBrowserShell {
    private emulator: V86
    private terminals: Terminal[]

    constructor(settings: {
        bios: string
        vga_bios: string
        initial_state: string
        font?: string
    }) {
        this.emulator = new V86({
            wasm_path: wasmUrl,
            // The root file system lives in memory and may use half of it.
            memory_size: 256 * 1024 * 1024,
            vga_memory_size: 2 * 1024 * 1024,
            // Like in vm/make-state.mjs, which saved the initial state.
            acpi: true,
            bios: {url: settings.bios},
            vga_bios: {url: settings.vga_bios},
            // The VM starts from a saved state (see vm/make-state.mjs), so it
            // needs no kernel or disk.
            initial_state: {url: settings.initial_state},
            disable_mouse: true,
            disable_keyboard: true,
            // No sound. v86 would load an audio worklet from a blob: URL,
            // which the Content-Security-Policy doesn't allow.
            disable_speaker: true,
            autostart: false,
            // ttyS1 to ttyS3, ttyS0 is always there.
            uart1: true,
            uart2: true,
            uart3: true,
        })

        this.terminals = [0, 1, 2, 3].map(
            (id) => new Terminal(id, this.emulator, {font: settings.font}),
        )
    }

    getTerminal(id: number): Terminal {
        if (id < 0 || id > 3) {
            throw new Error(`Terminal ID must be between 0 and 3, got ${id}`)
        }
        return this.terminals[id]
    }

    boot(): Promise<void> {
        return new Promise((resolve) => {
            this.emulator.add_listener("emulator-loaded", async () => {
                await this.emulator.run()
                resolve()
            })
        })
    }
}
