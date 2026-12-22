--
-- admin_disability_options.sql
--
SELECT
dt.disability_type_id,
dt.type_name,
dt.certificate_type,
cg.grade_id,
cg.grade_name
FROM m_disability_type AS dt
    INNER JOIN m_certificate_grade AS cg ON cg.disability_type_id = dt.disability_type_id
ORDER BY dt.disability_type_id,
    cg.sort_order