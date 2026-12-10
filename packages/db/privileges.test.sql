DO $$
DECLARE
  diff text;
BEGIN
  WITH expected (tbl, role, privs) AS (
    VALUES
      ('family', 'authenticated', 'INSERT,SELECT,UPDATE'),
      ('family_invite', 'authenticated', 'SELECT'),
      ('family_member', 'authenticated', 'SELECT'),
      ('family_settings', 'authenticated', 'INSERT,SELECT,UPDATE'),
      ('family_settings', 'powersync_role', 'SELECT'),
      ('meal', 'authenticated', 'INSERT,SELECT,UPDATE'),
      ('meal', 'powersync_role', 'SELECT'),
      ('meal_pref', 'authenticated', 'INSERT,SELECT,UPDATE'),
      ('meal_pref', 'powersync_role', 'SELECT'),
      ('pdf_import', 'authenticated', 'INSERT,SELECT,UPDATE'),
      ('plan_slot', 'authenticated', 'INSERT,SELECT,UPDATE'),
      ('plan_slot', 'powersync_role', 'SELECT'),
      ('profile', 'authenticated', 'INSERT,SELECT,UPDATE'),
      ('profile', 'powersync_role', 'SELECT'),
      ('recipe', 'authenticated', 'INSERT,SELECT,UPDATE'),
      ('recipe', 'powersync_role', 'SELECT'),
      ('shopping_check', 'authenticated', 'INSERT,SELECT,UPDATE'),
      ('shopping_check', 'powersync_role', 'SELECT'),
      ('shopping_extra', 'authenticated', 'INSERT,SELECT,UPDATE'),
      ('shopping_extra', 'powersync_role', 'SELECT'),
      ('week_plan', 'authenticated', 'INSERT,SELECT,UPDATE'),
      ('week_plan', 'powersync_role', 'SELECT')
  ),
  actual AS (
    SELECT c.relname::text AS tbl, r.role,
           string_agg(p.priv, ',' ORDER BY p.priv) AS privs
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace AND n.nspname = 'public'
     CROSS JOIN (VALUES ('anon'), ('authenticated'), ('authenticator'),
                        ('powersync_role'), ('meridian_auth')) r (role)
     CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
                        ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) p (priv)
     WHERE c.relkind IN ('r', 'p', 'v', 'm', 'f')
       AND has_table_privilege(r.role, c.oid, p.priv)
     GROUP BY 1, 2
  )
  SELECT string_agg(format('%s / %s: очікувано %s, є %s', tbl, role,
                           coalesce(e.privs, '—'), coalesce(a.privs, '—')),
                    E'\n' ORDER BY tbl, role)
    INTO diff
    FROM expected e
    FULL JOIN actual a USING (tbl, role)
   WHERE e.privs IS DISTINCT FROM a.privs;
  IF diff IS NOT NULL THEN
    RAISE EXCEPTION E'права на таблиці public не ті:\n%', diff;
  END IF;
END $$;

BEGIN;
SET LOCAL ROLE authenticated;
DO $$
DECLARE
  owner_id uuid := gen_random_uuid();
  guest_id uuid := gen_random_uuid();
  fam uuid;
  code text;
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub', owner_id)::text, true);
  fam := public.create_family('Сім''я з тесту прав');
  PERFORM set_config('request.jwt.claims', json_build_object('sub', owner_id, 'family_id', fam)::text, true);
  code := public.create_family_invite();
  PERFORM set_config('request.jwt.claims', json_build_object('sub', guest_id)::text, true);
  IF public.accept_family_invite(code) IS DISTINCT FROM fam THEN
    RAISE EXCEPTION 'код запрошення привів не в ту сім''ю';
  END IF;
  PERFORM set_config('request.jwt.claims', json_build_object('sub', guest_id, 'family_id', fam)::text, true);
  IF (SELECT count(*) FROM public.family_member) <> 2 THEN
    RAISE EXCEPTION 'член сім''ї не бачить обох членів';
  END IF;

  BEGIN
    INSERT INTO public.family_member (family_id, user_id) VALUES (fam, gen_random_uuid());
    RAISE EXCEPTION 'прямий INSERT у family_member пройшов';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.family_member SET email = 'someone@example.com';
    RAISE EXCEPTION 'прямий UPDATE у family_member пройшов';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.family_invite (family_id, code, expires_at)
    VALUES (fam, 'ABCDEF012345', now() + interval '50 years');
    RAISE EXCEPTION 'прямий INSERT у family_invite пройшов';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    UPDATE public.family_invite SET expires_at = now() + interval '50 years';
    RAISE EXCEPTION 'прямий UPDATE у family_invite пройшов';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
ROLLBACK;
