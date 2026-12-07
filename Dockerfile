# The game is a static website, so it is built with node and served by nginx.
# The npm dependencies come from a separate image (container/deps/Dockerfile),
# so this build needs no internet access.
#
#   podman build -t oh-my-git-2 .
#   podman run -p 8080:8080 -e GAME_LANG=de oh-my-git-2
ARG DEPS_IMAGE=localhost/oh-my-git-2-deps:latest
ARG RUNTIME_IMAGE=registry.access.redhat.com/ubi10/nginx-126

FROM ${DEPS_IMAGE} AS build
COPY --chown=1001:0 . .
# The files of the VM must be the ones that vm/build.sh made.
RUN cd public/v86 && sha256sum -c ../../container/v86.sha256 \
    && test "$(ls | sort)" = "$(awk '{print $2}' ../../container/v86.sha256 | sort)"
RUN npm run compile && npm run build

FROM ${RUNTIME_IMAGE}
USER 0
COPY container/nginx/nginx.d/ /opt/app-root/etc/nginx.d/
COPY container/nginx/nginx.default.d/ /opt/app-root/etc/nginx.default.d/
COPY container/nginx/snippets/ /opt/app-root/etc/oh-my-git/
COPY --chmod=755 container/start.sh /usr/local/bin/start-oh-my-git
RUN ln -sf /dev/stdout /var/log/nginx/access.log \
    && ln -sf /dev/stderr /var/log/nginx/error.log
COPY --from=build /opt/app-root/src/dist/ /opt/app-root/src/
USER 1001

# Default language of the game ("en" or "de"). Empty: the browser decides.
ENV GAME_LANG=""
# "true" shows all bonus levels and the diploma, for testing.
ENV GAME_DEV_MODE=""
EXPOSE 8080
CMD ["/usr/local/bin/start-oh-my-git"]
