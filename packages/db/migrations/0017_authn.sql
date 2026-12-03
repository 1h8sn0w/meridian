CREATE SCHEMA authn;

CREATE TABLE authn."user" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);

CREATE TABLE authn."session" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" uuid not null references authn."user" ("id") on delete cascade);

CREATE TABLE authn."account" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "accountId" text not null, "providerId" text not null, "userId" uuid not null references authn."user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);

CREATE TABLE authn."verification" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);

CREATE TABLE authn."jwks" ("id" uuid default pg_catalog.gen_random_uuid() not null primary key, "publicKey" text not null, "privateKey" text not null, "createdAt" timestamptz not null, "expiresAt" timestamptz, "alg" text, "crv" text);

CREATE INDEX "session_userId_idx" ON authn."session" ("userId");

CREATE INDEX "account_userId_idx" ON authn."account" ("userId");

CREATE INDEX "verification_identifier_idx" ON authn."verification" ("identifier");

CREATE ROLE meridian_auth LOGIN;

GRANT USAGE ON SCHEMA authn TO meridian_auth;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA authn TO meridian_auth;

CREATE OR REPLACE FUNCTION public.member_family_id(uid uuid) RETURNS uuid
  LANGUAGE sql
  STABLE
  SECURITY DEFINER
  SET search_path = public, pg_temp
AS $$
  SELECT m.family_id
    FROM public.family_member m
   WHERE m.user_id = uid
     AND m.deleted_at IS NULL;
$$;

REVOKE EXECUTE ON FUNCTION public.member_family_id(uuid) FROM PUBLIC;

DO $$
DECLARE
  r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon', 'authenticated', 'service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE EXECUTE ON FUNCTION public.member_family_id(uuid) FROM %I', r);
    END IF;
  END LOOP;
END
$$;

GRANT EXECUTE ON FUNCTION public.member_family_id(uuid) TO meridian_auth;

CREATE SCHEMA IF NOT EXISTS postgrest;

CREATE OR REPLACE FUNCTION postgrest.pre_config() RETURNS void
  LANGUAGE sql
  SECURITY DEFINER
  SET search_path = pg_catalog, pg_temp
AS $$
  SELECT set_config(
    'pgrst.jwt_secret',
    jsonb_build_object('keys', coalesce(jsonb_agg(
      k."publicKey"::jsonb || jsonb_build_object('kid', k.id, 'alg', k.alg)
    ), '[]'::jsonb))::text,
    true
  )
    FROM authn.jwks k
   WHERE k."expiresAt" IS NULL OR k."expiresAt" + interval '1 day' > now();
$$;

REVOKE EXECUTE ON FUNCTION postgrest.pre_config() FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticator') THEN
    GRANT USAGE ON SCHEMA postgrest TO authenticator;
    GRANT EXECUTE ON FUNCTION postgrest.pre_config() TO authenticator;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION authn.reload_postgrest_config() RETURNS trigger
  LANGUAGE plpgsql
AS $$
BEGIN
  NOTIFY pgrst, 'reload config';
  RETURN NULL;
END
$$;

REVOKE EXECUTE ON FUNCTION authn.reload_postgrest_config() FROM PUBLIC;

CREATE TRIGGER jwks_reload_postgrest_config AFTER INSERT OR UPDATE OR DELETE ON authn.jwks
  FOR EACH STATEMENT EXECUTE FUNCTION authn.reload_postgrest_config();
