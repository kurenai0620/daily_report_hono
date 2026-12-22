---
-- admin_users.sql
--
SELECT
u.user_id,
u.user_name,
u.support_category_id,
sc.category_name AS support_category_name,
COUNT(ud.user_disability_id) AS disability_count
FROM m_user AS u
    INNER JOIN m_support_category AS sc ON sc.support_category_id = u.support_category_id
    LEFT JOIN t_user_disability AS ud ON ud.user_id = u.user_id
GROUP BY u.user_id,
    u.user_name,
    u.support_category_id,
    sc.category_name
ORDER BY u.user_id