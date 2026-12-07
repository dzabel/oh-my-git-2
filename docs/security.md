# Security

Git Time Travel is a static website. Everything the game does happens in the player's browser: git runs in a small Linux VM inside the [v86](https://github.com/copy/v86) emulator (WebAssembly). The server only delivers files.

## What protects the game

-   **Content-Security-Policy:** the game only loads files from its own server and can't send data anywhere else (`container/nginx/snippets/security-headers`). v86 needs WebAssembly (`'wasm-unsafe-eval'`) and workers from `blob:` URLs.
-   **TLS** ends before the pod, at the OpenShift router or the ingress controller. nginx sends `Strict-Transport-Security`.
-   **Container:** nginx runs with any user ID (not root), the image has no build tools. The game image is built without internet access from an image with the npm dependencies.
-   **npm packages:** `npm run audit:all` (npm audit and trivy) must find nothing. Vulnerable versions of indirect dependencies are replaced with `overrides` in `package.json`.

## Where the Linux VM comes from

The VM is built from source with Buildroot ([vm](../vm), see the README):

-   The Buildroot release is checked against the hash from its signed `.sign` file, and Buildroot only accepts sources with a known hash (`BR2_DOWNLOAD_FORCE_CHECK_HASHES`). The kernel hash comes from kernel.org's signed `sha256sums.asc`.
-   The build runs as a normal user in a pinned Debian image. Behind a proxy that inspects TLS, its CA certificates are only used in the build stage, never in the results.
-   `vm/build.sh` saves the state of the booted VM and writes the checksums of all files in `public/v86` to `container/v86.sha256`. The container build fails if a file differs or if there is a file without a checksum.
-   `seabios.bin` and `vgabios.bin` are the BIOS files of the v86 repository.

## Linux VM: known CVEs and residual risk

The VM (Linux 6.18 LTS, BusyBox, git, vim, nano, ncurses, musl, zlib) has no network backend, no shared host files and no USB; the game talks to it only through serial ports. The player is logged in as root, and only the player and the game's level scripts provide input.

Because of this, a vulnerability inside the VM gives an attacker nothing the player doesn't already have: root in a throw-away VM that holds no secrets and can't reach the network. The security boundary is the v86 emulator and the browser sandbox, not the guest kernel. We keep v86 up to date and ship a restrictive Content-Security-Policy.

`docker build -f vm/Dockerfile --target cve-report` (Buildroot's pkg-stats) compares the packages with the NVD by version:

-   **git, vim, nano, ncurses, musl, zlib:** no known CVEs.
-   **BusyBox 1.38.0:** CVE-2026-38753 (awk), CVE-2026-38754 and CVE-2026-38755 (ash) are fixed with the patches in `vm/board/patches/busybox` (one upstream commit, two patches from the mailing list) and listed in `vm/external.mk`, so pkg-stats doesn't report them anymore.
-   **Linux kernel:** pkg-stats isn't a useful measure here. It reports CVEs that were fixed long ago in 6.18 stable, CVEs in parts of the kernel that aren't built, and old entries without a version range, while it misses most kernel CVEs published since mid-2026, which the NVD hasn't analysed yet. We therefore follow the latest 6.18 LTS release (set in `vm/configs/omg_defconfig`) and triage kernel CVEs against the data of the kernel CNA and this threat model. All kernel CVEs that are still open can only be triggered locally, and give nothing beyond the root access the player already has.
-   **gcc, bison and other host tools** are only used for the build and aren't part of the VM.

Residual risk: a player can crash or corrupt their own VM, for example with a crafted shell or awk script or by triggering a local kernel bug. Reloading the game restores the saved state. All players start from the same saved state, so the guest's random state and address layout are identical for everyone; this is accepted, since the VM holds no secrets.

If the threat model changes (levels from other people, a network backend for v86, content shared between players), this assessment has to be done again, including v86 itself and the terminal output of the VM in xterm.js.

## Before a release

1.  `npm run audit:all`
2.  `vm/build.sh` with the latest Buildroot release and the latest 6.18 kernel, then the CVE report.
3.  Build the container images and scan them with `trivy image`.
