--
-- user_reports.sql
--
SELECT
report_id,
user_id,
report_date,
TO_DATE(recorded_at::TEXT, 'YYYY-MM-DD') AS recorded_at,
body_temp_c,
bp_systolic,
bp_diastolic,
pulse_bpm,
spo2_pct,
condition_score,
mood_score,
meal_intake_staple,
meal_intake_main,
bedtime_hm AS bedtime,
wake_up_hm AS wake_up,
memo
FROM t_daily_report
WHERE user_id = %s
ORDER BY report_date DESC,
    recorded_at DESC,
    report_id DESC