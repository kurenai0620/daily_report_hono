--
-- user_info.sql
--
SELECT
u.user_id,
u.user_name,
sc.category_name AS support_category_name,
sc.short_name AS support_category_short,
ud.is_primary,
dt.type_name AS disability_type_name,
dt.certificate_type,
cg.grade_name,
cg.sort_order
FROM m_user AS u
    INNER JOIN m_support_category AS sc ON u.support_category_id = sc.support_category_id
    LEFT JOIN t_user_disability AS ud ON u.user_id = ud.user_id
    LEFT JOIN m_disability_type AS dt ON ud.disability_type_id = dt.disability_type_id
    LEFT JOIN m_certificate_grade AS cg ON ud.grade_id = cg.grade_id
WHERE u.user_id = %s
ORDER BY ud.is_primary DESC,
    cg.sort_order ASC,
    dt.disability_type_id ASC