ARG NODE_VERSION=24.22.3

FROM node:${NODE_VERSION}-alpine3.23 AS build
ENV PNPM_HOME=/pnpm
ENV PATH=$PNPM_HOME:$PATH
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/auth/package.json apps/auth/
COPY apps/web/package.json apps/web/
COPY packages/core/package.json packages/core/
COPY packages/db/package.json packages/db/
RUN pnpm install --frozen-lockfile --prod --filter @meridian/auth
COPY apps/auth/src apps/auth/src
RUN find apps/auth/src \( -name '*.test.ts' -o -name '*.md' \) -delete

FROM alpine:3.23 AS runtime
RUN apk upgrade --no-cache \
    && apk add --no-cache libstdc++ \
    && addgroup -S -g 902 auth \
    && adduser -S -D -u 902 -G auth -h /home/auth auth
COPY --from=build /usr/local/bin/node /usr/local/bin/node
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/apps/auth /app/apps/auth
COPY apps/web/public/icons/icon-192.png /app/apps/web/public/icons/
WORKDIR /app/apps/auth
ENV NODE_ENV=production
USER 902
EXPOSE 3000
CMD ["node", "src/server.ts"]
