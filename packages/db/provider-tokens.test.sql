BEGIN;

INSERT INTO authn."user" ("id", "name", "email", "emailVerified")
VALUES ('00000000-0000-4000-8000-000000000001', '', 'tokens@example.com', true);

INSERT INTO authn."account" ("accountId", "providerId", "userId", "accessToken", "refreshToken", "idToken",
                             "accessTokenExpiresAt", "refreshTokenExpiresAt", "scope", "password", "updatedAt")
VALUES
  ('1', 'google', '00000000-0000-4000-8000-000000000001', 'a', 'r', 'i', now(), now(), 'openid', NULL, now()),
  ('2', 'github', '00000000-0000-4000-8000-000000000001', 'a', NULL, NULL, NULL, NULL, 'read:user', NULL, now()),
  ('00000000-0000-4000-8000-000000000001', 'credential', '00000000-0000-4000-8000-000000000001',
   NULL, NULL, NULL, NULL, NULL, NULL, 'hash', now());

CREATE TEMP VIEW account_without_tokens AS
SELECT to_jsonb(a) - ARRAY['accessToken', 'refreshToken', 'idToken', 'accessTokenExpiresAt', 'refreshTokenExpiresAt'] AS data
  FROM authn."account" a;

CREATE TEMP TABLE account_before AS SELECT data FROM account_without_tokens;

\ir migrations/0021_clear_provider_tokens.sql
\ir migrations/0021_clear_provider_tokens.sql

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM authn."account"
     WHERE num_nonnulls("accessToken", "refreshToken", "idToken", "accessTokenExpiresAt", "refreshTokenExpiresAt") > 0
  ) THEN
    RAISE EXCEPTION 'у authn.account лишилися токени провайдера';
  END IF;
  IF EXISTS (
    (TABLE account_before EXCEPT TABLE account_without_tokens)
    UNION ALL
    (TABLE account_without_tokens EXCEPT TABLE account_before)
  ) THEN
    RAISE EXCEPTION 'очищення токенів змінило інші колонки authn.account';
  END IF;
END $$;

ROLLBACK;
