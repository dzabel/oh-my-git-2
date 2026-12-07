# The Linux VM of the game

The game runs a small Linux in the browser of the player, with [v86](https://github.com/copy/v86), an x86 emulator in WebAssembly. This folder builds that Linux with [Buildroot](https://buildroot.org/): a 32-bit kernel and an initramfs with BusyBox, Git, nano and vim.

## Building

`vm/build.sh` does everything:

1. Buildroot builds the kernel (`bzImage`) and the initramfs (`rootfs.cpio.gz`) in a container. They go to `vm/out`.
2. `make-state.mjs` boots them in v86 (in Node, without a browser) and saves the state of the running VM to `public/v86/initial-state.bin.zst`. The game loads this state, so it doesn't have to boot Linux in the browser.
3. The checksums of the files in `public/v86` go to `container/v86.sha256`. The container build of the game fails if a file differs or has no checksum.

Then commit `public/v86/initial-state.bin.zst` and `container/v86.sha256` together.

-   Docker is used by default, `CONTAINER_ENGINE=podman vm/build.sh` uses Podman.
-   Behind a proxy that inspects TLS, pass its CA certificates (only the certificates, no private key): `CA_CERTS=ca.pem vm/build.sh`. They are only used in the build stage. The downloads stay safe, because Buildroot checks their hashes.
-   The first build takes a while (it builds a compiler first). The downloads and the build directory are kept in build caches, so later builds are much faster.
-   The saved state differs a bit with every build (it depends on timing), so the checksum changes too, even without any change in this folder.

## Files

-   `Dockerfile`: the build, see "The stages of the Dockerfile" below.
-   `build.sh`: runs the build, saves the state and writes the checksums.
-   `configs/omg_defconfig`: the Buildroot configuration: CPU, packages, kernel version, ...
-   `board/linux.fragment`: additions to the configuration of the kernel.
-   `board/rootfs-overlay`: files that are copied into the file system of the VM, over the ones from Buildroot.
-   `board/patches/<package>`: patches for packages, and hashes for sources that Buildroot doesn't know (the kernel version is newer than the one in Buildroot).
-   `external.desc`, `external.mk`, `Config.in`: make this folder a Buildroot "external tree". There are no own packages; `external.mk` only lists CVEs that are fixed with patches.
-   `make-state.mjs`: boots the VM and saves its state.
-   `out`: the result of the build, not in Git.

## The stages of the Dockerfile

The build doesn't make an image that runs. It makes two files. That's why the Dockerfile has several stages:

-   **`build`**: a pinned Debian image with a compiler and everything else Buildroot needs. It downloads Buildroot, checks its hash, and builds the kernel and the initramfs, as a normal user. This stage is several gigabytes big.
-   **The last stage, `FROM scratch`**: an empty image, into which only the two finished files are copied. `build.sh` runs `docker build -o type=local,dest=vm/out`, which writes the content of the last stage as files to `vm/out`. Without the empty stage, the whole Debian file system with the compiler would end up there.
-   **`cve-report-build`** and **`cve-report`** (`FROM scratch` again): optional, only built with `--target cve-report`. They use the result of `build` and compare all packages of the VM with the database of known CVEs (Buildroot's `pkg-stats`). The empty stage at the end again makes sure that only the report is written out. A normal build skips these two stages.

## Customizing the VM

After every change: run `vm/build.sh`, then try the game with `npm run dev`. Look at a few levels, the terminal, umlauts in nano, and the graph. `tests/test_levels.py` runs the levels with the Git of your computer, not in the VM, so it doesn't test the VM.

**Adding a package.** Packages are options in `configs/omg_defconfig`, like `BR2_PACKAGE_NANO=y`. The name of the option is in Buildroot's `package/<name>/Config.in`. Some packages need other options (`depends on`) or select them by themselves (`select`): add the ones it depends on, too. Keep the VM small: every package makes the download of the game bigger and the boot state larger. Add a short comment why the package is needed.

The [Buildroot manual](https://buildroot.org/downloads/manual/manual.html) describes the options and how packages are configured.

**Adding or changing files in the VM.** Put them into `board/rootfs-overlay`, with the same path as in the VM. For example, `etc/profile.d/locale.sh` sets the language of the shells. Files that must be executable have to be executable in Git (`git update-index --chmod=+x`).

**Changing the kernel configuration.** Add the options (`CONFIG_...=y`) to `board/linux.fragment`. It's added to the default configuration of the architecture. Kernel options that the game needs:

-   `CONFIG_SERIAL_8250*`: the four serial ports. The game talks to the VM only through them: one terminal for the player, one in the background, and two spare ones. Each gets a root shell in `board/rootfs-overlay/etc/inittab`.
-   `CONFIG_BLK_DEV_INITRD`, `CONFIG_RD_GZIP`: the VM runs from the initramfs, there is no disk.

**Patching a package.** Put the patch into `board/patches/<package>/<version>/`, numbered like `0001-short-description.patch`. Buildroot applies it after its own patches. If the patch fixes a CVE, add the CVE to `external.mk` with `<PACKAGE>_IGNORE_CVES`, so the CVE report doesn't list it anymore, and describe it in [docs/security.md](../docs/security.md). Remove patches and entries that a new version already includes.

**Changing the emulator settings.** The memory size and the other settings of v86 are in `make-state.mjs` and in `src/shell.ts`. They must be the same in both, or the saved state doesn't fit.

## Updating

**Buildroot (all packages).** Buildroot releases every three months (`2026.11`, `2027.02`, ...) and has long-term releases with security updates.

1.  Download `buildroot-<version>.tar.xz.sign` from [buildroot.org/downloads](https://buildroot.org/downloads/) and check its signature.
2.  Set `BUILDROOT_VERSION` and `BUILDROOT_SHA256` (the sha256 from the `.sign` file) in the `Dockerfile`.
3.  Check the patches in `board/patches`: if a package has a new version, move or remove its patches, and its entries in `external.mk`.
4.  Run `vm/build.sh`, try the game, and make the CVE report (below).

**Linux kernel.** The VM follows the latest 6.18 LTS release, which is newer than the one in Buildroot.

1.  Set `BR2_LINUX_KERNEL_CUSTOM_VERSION_VALUE` in `configs/omg_defconfig`.
2.  Take the hash of `linux-<version>.tar.xz` from kernel.org's signed [sha256sums.asc](https://cdn.kernel.org/pub/linux/kernel/v6.x/sha256sums.asc), check its signature, and put it into `board/patches/linux/linux.hash`.
3.  For a new major version (for example 6.24 instead of 6.18), also change `BR2_PACKAGE_HOST_LINUX_HEADERS_CUSTOM_6_18`, and the hash in `board/patches/linux-headers/linux-headers.hash`.

**v86.** v86 comes from npm (`package.json`). The saved state only works with the v86 version it was saved with: after an update of v86, run `vm/build.sh` again. `seabios.bin` and `vgabios.bin` in `public/v86` come from the v86 repository; update them when v86 has new ones.

**The Debian image of the build.** It's pinned with its digest (`DEBIAN_IMAGE` in the `Dockerfile`). It only runs the build and isn't part of the VM. Update the digest now and then.

## Checking for known CVEs

    docker build -f vm/Dockerfile --target cve-report -o type=local,dest=vm/out vm

This needs internet access, and writes `vm/out/pkg-stats.html` (and `.json`). It compares the version of every package with the NVD. Container scanners like trivy don't recognize Buildroot systems, so they report no CVEs, which says nothing. How to read the report, especially for the kernel, and which risks remain is described in [docs/security.md](../docs/security.md).
