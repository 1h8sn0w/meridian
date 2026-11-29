ARG NODE_VERSION=24.22.3

FROM journeyapps/powersync-service:1.29.1 AS upstream
ARG NODE_VERSION
RUN test "$(node -v)" = "v$NODE_VERSION"

FROM node:${NODE_VERSION}-alpine3.23 AS node

FROM alpine:3.23 AS runtime
RUN apk upgrade --no-cache \
    && apk add --no-cache ca-certificates libatomic libstdc++ \
    && addgroup -S -g 901 web \
    && adduser -S -D -u 901 -G web -h /home/web web
COPY --from=node /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY --from=upstream /app/ ./
ENV SHA= NODE_ENV=production
RUN mkdir -p .probes && chown -R web:web .probes
USER 901
ENTRYPOINT ["node", "service/lib/entry.js"]
CMD ["start"]
