CREATE OR REPLACE FUNCTION authn.copy_email_to_member() RETURNS trigger
  LANGUAGE plpgsql
  SECURITY DEFINER
  SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE public.family_member
     SET email = NEW.email
   WHERE user_id = NEW.id
     AND deleted_at IS NULL;
  RETURN NULL;
END
$$;

REVOKE EXECUTE ON FUNCTION authn.copy_email_to_member() FROM PUBLIC;

CREATE TRIGGER user_email_to_member AFTER UPDATE OF "email" ON authn."user"
  FOR EACH ROW WHEN (OLD."email" IS DISTINCT FROM NEW."email")
  EXECUTE FUNCTION authn.copy_email_to_member();
