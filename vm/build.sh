#!/bin/sh
# Builds the Linux VM of the game and its saved state:
#
# 1. Buildroot builds the kernel and the initramfs in a container (vm/out).
# 2. vm/make-state.mjs boots them in v86 and saves the state to
#    public/v86/initial-state.bin.zst, which the game loads.
# 3. The checksums of the files in public/v86 go to container/v86.sha256,
#    which the container build checks.
#
# Behind a proxy that inspects TLS: CA_CERTS=ca.pem vm/build.sh
set -eu
cd "$(dirname "$0")/.."
ENGINE=${CONTAINER_ENGINE:-docker}

set -- -f vm/Dockerfile -o type=local,dest=vm/out
if [ -n "${CA_CERTS:-}" ]; then
    set -- "$@" --secret "id=ca,src=$CA_CERTS" \
        --build-arg "CA_ID=$(sha256sum < "$CA_CERTS" | cut -c1-64)"
fi
"$ENGINE" build "$@" vm

node vm/make-state.mjs vm/out public/v86/initial-state.bin.zst
(cd public/v86 && sha256sum initial-state.bin.zst seabios.bin vgabios.bin) \
    > container/v86.sha256
cat container/v86.sha256
