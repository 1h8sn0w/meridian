\set pgpass `echo "$POSTGRES_PASSWORD"`

CREATE ROLE anon NOLOGIN NOINHERIT;
CREATE ROLE authenticated NOLOGIN NOINHERIT;
CREATE ROLE authenticator NOINHERIT LOGIN PASSWORD :'pgpass';
GRANT anon TO authenticator;
GRANT authenticated TO authenticator;
