#!/bin/sh
# Runs tests/test_levels.py in an Alpine container: BusyBox sh and a current
# Git, like the Linux VM that runs in the browser.
set -e
cd "$(dirname "$0")/.."
ENGINE=${CONTAINER_ENGINE:-$(command -v podman || command -v docker)}
IMAGE=${OMG_TEST_IMAGE:-oh-my-git-2-level-tests}
if ! "$ENGINE" image inspect "$IMAGE" >/dev/null 2>&1; then
    printf 'FROM docker.io/library/alpine:3\nRUN apk add --no-cache git python3\n' \
        | "$ENGINE" build -t "$IMAGE" -
fi
exec "$ENGINE" run --rm -v "$PWD:/src:ro" -w /src "$IMAGE" \
    python3 tests/test_levels.py "$@"
