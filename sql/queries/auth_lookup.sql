--
-- auth_lookup.sql
--
SELECT login_id, password_hash, user_id
FROM login_credentials
WHERE login_id = %s