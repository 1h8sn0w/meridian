ARG NODE_VERSION=24.22.3
ARG WS_VERSION=8.23.1
ARG WS_SHA512=d6bcd60d237434e8b7b69c201ec404c63591a0a506b630a427681945a691b738582dba0ccad388f698fd3d4ef20a0637edabaa75de0ec8ba1f6436e47ae6663c
ARG WS_DIR=/app/node_modules/.pnpm/ws@8.22.0/node_modules/ws
ARG SEMVER_VERSION=7.8.6
ARG SEMVER_SHA512=f65a52494e0c972de6aedaeec0bb3578b2bafa0cdbcea78117044d8c88c4fbd2ee0e959d61cb6b4254377a3d489608bb8249e9b134673e82cff03a421ea1c827
ARG SEMVER_DIRS="semver@7.6.2 semver@7.7.3 semver@7.8.5"

FROM journeyapps/powersync-service:1.29.1 AS upstream
ARG NODE_VERSION
RUN test "$(node -v)" = "v$NODE_VERSION"

FROM alpine:3.23 AS npm
ARG WS_VERSION
ARG WS_SHA512
ARG SEMVER_VERSION
ARG SEMVER_SHA512
RUN fetch() { wget -q -O "/$1.tgz" "https://registry.npmjs.org/$1/-/$1-$2.tgz" \
      && echo "$3  /$1.tgz" | sha512sum -c - \
      && mkdir "/$1" \
      && tar -xzf "/$1.tgz" -C "/$1" --strip-components=1; } \
    && fetch ws "$WS_VERSION" "$WS_SHA512" \
    && fetch semver "$SEMVER_VERSION" "$SEMVER_SHA512"

FROM upstream AS app
ARG WS_DIR
ARG SEMVER_DIRS
USER root
RUN test -d "$WS_DIR" && rm -rf "$WS_DIR"
RUN cd /app && for p in node_modules/.pnpm/node_modules/mongodb \
      node_modules/.pnpm/mongodb@6.20.0_@mongodb-js+zstd@2.0.1_snappy@7.3.3 \
      libs/lib-mongodb modules/module-mongodb modules/module-mongodb-storage \
      node_modules/.pnpm/node_modules/mssql node_modules/.pnpm/mssql@12.2.1 \
      node_modules/.pnpm/node_modules/tedious node_modules/.pnpm/tedious@19.2.1 \
      modules/module-mssql \
      node_modules/.pnpm/node_modules/mysql2 node_modules/.pnpm/mysql2@3.24.5_@types+node@25.5.0 \
      node_modules/.pnpm/node_modules/node-sql-parser node_modules/.pnpm/node-sql-parser@5.3.9 \
      node_modules/.pnpm/node_modules/@powersync/mysql-zongji node_modules/.pnpm/@powersync+mysql-zongji@0.6.2 \
      node_modules/.pnpm/@vlasky+mysql@2.18.6 \
      modules/module-mysql; do \
      test -L "$p" || test -d "$p" || exit 1; rm -rf "$p"; done
COPY --from=npm /ws $WS_DIR
COPY --from=npm /semver /tmp/semver
RUN cd /app/node_modules/.pnpm && for v in $SEMVER_DIRS; do \
      rm -r "$v/node_modules/semver" && cp -r /tmp/semver "$v/node_modules/semver" || exit 1; done \
    && rm -r /tmp/semver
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
