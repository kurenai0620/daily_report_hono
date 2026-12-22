--
-- admin_disability.sql
--
SELECT
user_disability_id,
disability_type_id,
grade_id,
is_primary
FROM t_user_disability
WHERE user_disability_id = %s
    AND user_id = %s