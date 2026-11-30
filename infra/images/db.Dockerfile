FROM supabase/postgres:17.12.0.002 AS runtime
RUN apk del curl \
  && apk upgrade --no-cache \
  && rm -rf /nix/store/*-supabase-groonga-*/share/groonga/html
