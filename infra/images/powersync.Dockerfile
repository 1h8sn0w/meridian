ARG NODE_VERSION=24.22.3
ARG WS_VERSION=8.23.1
ARG WS_SHA512=d6bcd60d237434e8b7b69c201ec404c63591a0a506b630a427681945a691b738582dba0ccad388f698fd3d4ef20a0637edabaa75de0ec8ba1f6436e47ae6663c
ARG WS_DIR=/app/node_modules/.pnpm/ws@8.22.0/node_modules/ws
ARG MONGODB_PATHS="node_modules/.pnpm/node_modules/mongodb node_modules/.pnpm/mongodb@6.20.0_@mongodb-js+zstd@2.0.1_snappy@7.3.3 libs/lib-mongodb modules/module-mongodb modules/module-mongodb-storage"

FROM journeyapps/powersync-service:1.29.1 AS upstream
ARG NODE_VERSION
RUN test "$(node -v)" = "v$NODE_VERSION"

FROM alpine:3.23 AS ws
ARG WS_VERSION
ARG WS_SHA512
RUN wget -q -O /ws.tgz "https://registry.npmjs.org/ws/-/ws-$WS_VERSION.tgz" \
    && echo "$WS_SHA512  /ws.tgz" | sha512sum -c - \
    && mkdir /ws \
    && tar -xzf /ws.tgz -C /ws --strip-components=1

FROM upstream AS app
ARG WS_DIR
ARG MONGODB_PATHS
USER root
RUN test -d "$WS_DIR" && rm -rf "$WS_DIR"
RUN cd /app && for p in $MONGODB_PATHS; do test -L "$p" || test -d "$p" || exit 1; rm -rf "$p"; done
COPY --from=ws /ws $WS_DIR
RUN cd /app/service && node --input-type=module -e 'const { DYNAMIC_MODULES: m } = await import("./lib/util/modules.js"); await m.connection.postgresql(); await m.storage.postgresql()'

FROM node:${NODE_VERSION}-alpine3.23 AS node

FROM alpine:3.23 AS runtime
RUN apk upgrade --no-cache \
    && apk add --no-cache ca-certificates libatomic libstdc++ \
    && addgroup -S -g 901 web \
    && adduser -S -D -u 901 -G web -h /home/web web
COPY --from=node /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY --from=app /app/ ./
ENV SHA= NODE_ENV=production
RUN mkdir -p .probes && chown -R web:web .probes
USER 901
ENTRYPOINT ["node", "service/lib/entry.js"]
CMD ["start"]
