# Image with all npm dependencies. Build it once with internet access (or an
# npm mirror) and push it to your registry. The game image can then be built
# without internet access.
#
#   podman build -f container/deps/Dockerfile -t oh-my-git-2-deps .
#   podman build --build-arg NPM_REGISTRY=https://npm.example.com/ ...
ARG NODE_IMAGE=registry.access.redhat.com/ubi10/nodejs-22
FROM ${NODE_IMAGE}

# Build arguments are visible in the image history, so the URL must not
# contain credentials. It is only used for this command, not saved in .npmrc.
ARG NPM_REGISTRY=
COPY --chown=1001:0 package.json package-lock.json ./
# Behind a proxy that inspects TLS, pass its CA certificates as a secret:
#   podman build --secret id=ca,src=ca.pem ...
# They are only used for this command and don't end up in the image.
RUN --mount=type=secret,id=ca,required=false,mode=0444 \
    if [ -n "$NPM_REGISTRY" ]; then export npm_config_registry="$NPM_REGISTRY"; fi \
    && if [ -f /run/secrets/ca ]; then export NODE_EXTRA_CA_CERTS=/run/secrets/ca; fi \
    && npm ci \
    && npm cache clean --force
