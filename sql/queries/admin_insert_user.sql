--
-- admin_insert_user.sql
--
INSERT INTO m_user (user_id, user_name, support_category_id)
VALUES (%s, %s, %s)