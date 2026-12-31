BEGIN;

INSERT INTO authn."user" ("id", "name", "email", "emailVerified")
VALUES
  ('00000000-0000-4000-8000-000000000001', '', 'old@example.com', true),
  ('00000000-0000-4000-8000-000000000002', '', 'other@example.com', true);

INSERT INTO public.family (id, name)
VALUES ('00000000-0000-4000-8000-00000000000f', 'Сім''я з тесту пошти');

INSERT INTO public.family_member (family_id, user_id, email)
VALUES
  ('00000000-0000-4000-8000-00000000000f', '00000000-0000-4000-8000-000000000001', 'old@example.com'),
  ('00000000-0000-4000-8000-00000000000f', '00000000-0000-4000-8000-000000000002', 'other@example.com');

SET LOCAL ROLE meridian_auth;
UPDATE authn."user" SET "email" = 'new@example.com' WHERE "email" = 'old@example.com';
RESET ROLE;

DO $$
BEGIN
  IF (SELECT array_agg(email ORDER BY email) FROM public.family_member
       WHERE family_id = '00000000-0000-4000-8000-00000000000f')
     IS DISTINCT FROM ARRAY['new@example.com', 'other@example.com'] THEN
    RAISE EXCEPTION 'зміна пошти акаунта не дійшла до family_member або зачепила інших';
  END IF;
END $$;

ROLLBACK;
