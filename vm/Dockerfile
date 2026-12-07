# Builds the Linux VM of the game with Buildroot: a kernel (bzImage) and an
# initramfs (rootfs.cpio.gz). Buildroot checks the hashes of all sources it
# downloads. See vm/build.sh, which also creates the snapshot of the VM.
#
#   docker build -f vm/Dockerfile -o type=local,dest=vm/out vm
#
# A report of the known CVEs of all packages (needs internet access):
#
#   docker build -f vm/Dockerfile --target cve-report -o type=local,dest=vm/out vm
#
# Behind a proxy that inspects TLS, pass its CA certificates (PEM) with
# --secret id=ca,src=ca.pem. They are only used in the build stage. The
# downloads stay safe: their hashes are checked.
ARG DEBIAN_IMAGE=docker.io/library/debian:trixie-slim@sha256:8aa5a7bf5a1955bddbe7d74fcdd0b91ab30e74362a8b73af672b0481b35b44a0
FROM ${DEBIAN_IMAGE} AS build

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        bc build-essential bzip2 ca-certificates cpio file git gzip patch \
        perl python3 rsync unzip wget xz-utils \
    && rm -rf /var/lib/apt/lists/*
# BuildKit doesn't see the content of secrets, so CA_ID (a hash of the
# certificates, set by vm/build.sh) makes a new certificate run this again.
ARG CA_ID=
RUN --mount=type=secret,id=ca,required=false \
    if [ -s /run/secrets/ca ]; then \
        cp /run/secrets/ca /usr/local/share/ca-certificates/extra.crt \
        && update-ca-certificates; \
    fi

# The release and its hash, from the signed buildroot-<version>.tar.xz.sign.
ARG BUILDROOT_VERSION=2026.11
ARG BUILDROOT_SHA256=55ca95e9c864403ebd87e346110a68d8c079644e9922cd886872674e4797d616

RUN useradd --create-home --uid 1000 build
USER build
WORKDIR /home/build
RUN wget -q https://buildroot.org/downloads/buildroot-${BUILDROOT_VERSION}.tar.xz \
    && echo "${BUILDROOT_SHA256}  buildroot-${BUILDROOT_VERSION}.tar.xz" | sha256sum -c \
    && tar xf buildroot-${BUILDROOT_VERSION}.tar.xz \
    && mv buildroot-${BUILDROOT_VERSION} buildroot \
    && rm buildroot-${BUILDROOT_VERSION}.tar.xz

# The downloads and the build directory are kept in caches (locked, so two
# builds can't use them at the same time). Buildroot only builds correctly
# from scratch after a change of the configuration, so the build directory is
# emptied when any of the Buildroot files changed. The output of make goes to a log file,
# it's too long for the build log.
ENV BR2_DL_DIR=/home/build/dl
COPY --chown=build external.desc external.mk Config.in omg/
COPY --chown=build configs omg/configs
COPY --chown=build board omg/board
RUN --mount=type=cache,id=omg-vm-dl,target=/home/build/dl,uid=1000,gid=1000,sharing=locked \
    --mount=type=cache,id=omg-vm-out,target=/home/build/out,uid=1000,gid=1000,sharing=locked \
    config=$(cd omg && find . -type f | sort | xargs cat | cat ../buildroot/Makefile - | sha256sum) \
    && if [ "$config" != "$(cat out/.omg-config 2>/dev/null)" ]; then \
        find out -mindepth 1 -delete; \
    fi \
    && echo "$config" > out/.omg-config \
    && make -C buildroot BR2_EXTERNAL=/home/build/omg O=/home/build/out omg_defconfig \
    && { make -C out > out/build.log 2>&1 || { tail -100 out/build.log; exit 1; }; } \
    && mkdir images \
    && cp out/images/bzImage out/images/rootfs.cpio.gz images/

FROM build AS cve-report-build
USER root
RUN apt-get update \
    && apt-get install -y --no-install-recommends python3-aiohttp python3-setuptools \
    && rm -rf /var/lib/apt/lists/*
USER build
# Compares the packages with the NVD (a copy on GitHub) and with the latest
# upstream versions. The links of the packages aren't checked. pkg-stats
# wants Buildroot as a git repository, for the commit in the report.
RUN --mount=type=cache,id=omg-vm-out,target=/home/build/out,uid=1000,gid=1000,sharing=locked \
    --mount=type=cache,id=omg-vm-nvd,target=/home/build/nvd,uid=1000,gid=1000,sharing=locked \
    mkdir report \
    && git -C buildroot init -q \
    && git -C buildroot -c user.name=build -c user.email=build@localhost \
        commit -q --allow-empty -m "Buildroot ${BUILDROOT_VERSION}" \
    && cd out \
    && ../buildroot/support/scripts/pkg-stats -c --disable url --nvd-path /home/build/nvd \
        --json ../report/pkg-stats.json --html ../report/pkg-stats.html

FROM scratch AS cve-report
COPY --from=cve-report-build /home/build/report/ /

FROM scratch
COPY --from=build /home/build/images/ /
