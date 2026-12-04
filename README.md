# Git Time Travel

An interactive Git learning game, using a tiny Linux VM in your browser. It has a learning path of levels in English and German, achievements, and a free play mode.

This is a fork of [Oh My Git! 2.0](https://github.com/git-learning-game/oh-my-git-2) by [bleeptrack](https://bleeptrack.de) and [blinry](https://blinry.org), with a new look, levels from the original [Oh My Git!](https://ohmygit.org), translations, and a container image.

## Development setup

-   `npm install`
-   `npm run dev`

## Container

The game is a static website, served by nginx on port 8080. It runs with any user ID, so it also works on OpenShift.

The npm dependencies are built into their own image first. After that, the game image can be built without internet access:

-   `docker build -f container/deps/Dockerfile -t localhost/oh-my-git-2-deps .`
-   `docker build -t oh-my-git-2 .`
-   `docker run -p 8080:8080 -e GAME_LANG=de oh-my-git-2`

`GAME_LANG` (`en` or `de`) sets the default language. Without it, the browser language is used. To use images from your own registry, pass `--build-arg DEPS_IMAGE=...`, `--build-arg NODE_IMAGE=...` and `--build-arg RUNTIME_IMAGE=...`, and `--build-arg NPM_REGISTRY=...` for an npm mirror (without credentials in the URL, build arguments are visible in the image history).

A Helm chart is in [helm/oh-my-git-2](helm/oh-my-git-2). It only uses standard Kubernetes objects (Deployment, Service, Ingress), so it works on Kubernetes and on OpenShift:

-   `helm install oh-my-git-2 helm/oh-my-git-2 --set ingress.host=git.example.com`

TLS ends before the pod, at the OpenShift router (edge termination, the default in the chart) or at the ingress controller (`ingress.tlsSecretName`). The pod itself only speaks HTTP.

## Credits

This project uses the awesome [v86](https://github.com/copy/v86) library, which is released under the BSD-2-Clause license.

## License

[Blue Oak Model License 1.0.0](LICENSE.md) – a [modern alternative](https://writing.kemitchell.com/2019/03/09/Deprecation-Notice.html) to the MIT license. It's a a pleasant read! :)
