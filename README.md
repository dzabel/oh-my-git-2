# Git Time Travel

An interactive Git learning game, using a tiny Linux VM in your browser. It has a learning path of levels in English and German, achievements, and a free play mode.

This is a fork of [Oh My Git! 2.0](https://github.com/git-learning-game/oh-my-git-2) by [bleeptrack](https://bleeptrack.de) and [blinry](https://blinry.org), with a new look, levels from the original [Oh My Git!](https://ohmygit.org), translations, and a container image.

## Development setup

-   `npm install`
-   `npm run dev`

## Linux VM

The game runs git in a small Linux VM in the browser ([v86](https://github.com/copy/v86)). It is built with [Buildroot](https://buildroot.org) from the configuration in [vm](vm): Linux, BusyBox, git, nano and vim. The game only loads a saved state of the booted VM (`public/v86/initial-state.bin.zst`), so it starts in a few seconds.

To build the VM again, for example to get security updates (needs Docker or Podman, Node 22.15 or newer and about 40 minutes):

-   `vm/build.sh` (see [vm/README.md](vm/README.md)) builds the kernel and the initramfs, saves the state of the VM to `public/v86` and writes the checksums to `container/v86.sha256`. The container build checks them.
-   `docker build -f vm/Dockerfile --target cve-report -o type=local,dest=vm/out vm` writes a report of the known CVEs of all packages to `vm/out/pkg-stats.html`.

Behind a proxy that inspects TLS, pass its CA certificates: `CA_CERTS=ca.pem vm/build.sh`. The saved state differs a bit with every build (it depends on timing), so the checksums change too. The state only works with the v86 version it was saved with: after an update of v86, run `vm/build.sh` again.

`seabios.bin` and `vgabios.bin` are the BIOS files from the [v86 repository](https://github.com/copy/v86/tree/master/bios) (git blobs `8c9ab8ff` and `bd393e2b`).

How the VM is checked for known CVEs, and what remains, is described in [docs/security.md](docs/security.md).

For newer versions of the packages, raise `BUILDROOT_VERSION` and `BUILDROOT_SHA256` in [vm/Dockerfile](vm/Dockerfile) (from the signed `buildroot-<version>.tar.xz.sign`).

## Container

The game is a static website, served by nginx on port 8080. It runs with any user ID, so it also works on OpenShift.

A prebuilt image for amd64 and arm64 is on Docker Hub: [dzabel/git-zeitreise](https://hub.docker.com/r/dzabel/git-zeitreise). Its tags are the releases of the game (like `1.0.0`, from the Git tag `v1.0.0`), and `latest`:

-   `docker run -p 8080:8080 -e GAME_LANG=de docker.io/dzabel/git-zeitreise`

To build it yourself: the npm dependencies are built into their own image first. After that, the game image can be built without internet access:

-   `docker build -f container/deps/Dockerfile -t localhost/oh-my-git-2-deps .` (behind a proxy that inspects TLS, add `--secret id=ca,src=ca.pem` with its CA certificates, not its private key)
-   `docker build -t oh-my-git-2 .`
-   `docker run -p 8080:8080 -e GAME_LANG=de oh-my-git-2`

`GAME_LANG` (`en` or `de`) sets the default language. Without it, the browser language is used. `GAME_DEV_MODE=true` switches on the developer mode: all bonus levels and the diploma are shown, for testing (with `npm run dev`: `VITE_GAME_DEV_MODE=true npm run dev`; don't set it for `npm run build`, it would be built into the game and can't be switched off). To use images from your own registry, pass `--build-arg DEPS_IMAGE=...`, `--build-arg NODE_IMAGE=...` and `--build-arg RUNTIME_IMAGE=...`, and `--build-arg NPM_REGISTRY=...` for an npm mirror (without credentials in the URL, build arguments are visible in the image history).

A Helm chart is in [helm/oh-my-git-2](helm/oh-my-git-2). It only uses standard Kubernetes objects (Deployment, Service, Ingress), so it works on Kubernetes and on OpenShift:

-   `helm install oh-my-git-2 helm/oh-my-git-2 --set ingress.host=git.example.com`

TLS ends before the pod, at the OpenShift router (edge termination, the default in the chart) or at the ingress controller (`ingress.tlsSecretName`). The pod itself only speaks HTTP.

## Credits

This project uses the awesome [v86](https://github.com/copy/v86) library, which is released under the BSD-2-Clause license.

## License

[Blue Oak Model License 1.0.0](LICENSE.md) – a [modern alternative](https://writing.kemitchell.com/2019/03/09/Deprecation-Notice.html) to the MIT license. It's a a pleasant read! :)
