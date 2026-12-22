--
-- admin_insert_disability.sql
--
INSERT INTO t_user_disability (
user_disability_id,
user_id,
disability_type_id,
grade_id,
is_primary
)
VALUES (%s, %s, %s, %s, %s)