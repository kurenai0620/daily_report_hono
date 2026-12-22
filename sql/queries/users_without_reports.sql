--
-- Users without reports
--
SELECT
u.user_id,
u.user_name
FROM m_user AS u
WHERE NOT EXISTS (
        SELECT 1
        FROM t_daily_report AS r
        WHERE r.user_id = u.user_id
    )
ORDER BY u.user_id