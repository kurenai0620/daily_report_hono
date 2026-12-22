--
-- List all reports
--
SELECT
b.report_id,
a.user_id,
a.user_name,
b.report_date,
TO_DATE(b.recorded_at::TEXT, 'YYYY-MM-DD') AS recorded_at,
b.body_temp_c,
b.bp_systolic,
b.bp_diastolic,
b.pulse_bpm,
b.spo2_pct,
b.condition_score,
b.mood_score,
b.meal_intake_staple,
b.meal_intake_main,
b.bedtime_hm AS bedtime,
b.wake_up_hm AS wake_up,
b.memo
FROM t_daily_report AS b
    INNER JOIN m_user AS a ON a.user_id = b.user_id
ORDER BY b.report_date DESC,
    b.recorded_at DESC,
    b.report_id DESC,
    a.user_id ASC