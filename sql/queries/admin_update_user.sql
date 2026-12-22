--
-- admin_update_user.sql
--
UPDATE m_user
SET user_name = %s,
    support_category_id = %s
WHERE user_id = %s