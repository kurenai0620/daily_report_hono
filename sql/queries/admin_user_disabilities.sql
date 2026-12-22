--
-- admin_user_disabilities.sql
--
SELECT
ud.user_disability_id,
ud.disability_type_id,
ud.grade_id,
ud.is_primary,
dt.type_name,
dt.certificate_type,
cg.grade_name
FROM t_user_disability AS ud
    INNER JOIN m_disability_type AS dt ON dt.disability_type_id = ud.disability_type_id
    INNER JOIN m_certificate_grade AS cg ON cg.grade_id = ud.grade_id
WHERE ud.user_id = %s
ORDER BY ud.is_primary DESC,
    dt.disability_type_id,
    cg.sort_order