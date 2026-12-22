--
-- admin_delete_disability.sql
--
DELETE FROM t_user_disability
WHERE user_disability_id = %s
    AND user_id = %s