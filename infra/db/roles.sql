CREATE ROLE anon NOLOGIN NOINHERIT;
CREATE ROLE authenticated NOLOGIN NOINHERIT;
CREATE ROLE authenticator NOINHERIT LOGIN;
GRANT anon TO authenticator;
GRANT authenticated TO authenticator;
