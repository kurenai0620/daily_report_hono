--
-- admin_user.sql
SELECT user_id,
    user_name,
    support_category_id
FROM m_user
WHERE user_id = %s