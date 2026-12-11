FROM postgres:17 AS runtime
RUN apt-get update \
  && apt-get upgrade -y --no-install-recommends \
  && rm -f /usr/local/bin/gosu \
  && sed -i 's#exec gosu postgres #exec setpriv --reuid=postgres --regid=postgres --init-groups #' /usr/local/bin/docker-entrypoint.sh \
  && rm -rf /var/lib/apt/lists/*

FROM scratch AS flat
COPY --from=runtime / /
ENV PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/lib/postgresql/17/bin \
    LANG=en_US.utf8 \
    PG_MAJOR=17 \
    PGDATA=/var/lib/postgresql/data
VOLUME /var/lib/postgresql/data
EXPOSE 5432
STOPSIGNAL SIGINT
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["postgres"]
