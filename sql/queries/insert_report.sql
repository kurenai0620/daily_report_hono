--
-- Insert a new daily report record
--
INSERT INTO t_daily_report (
user_id,
report_date,
recorded_at,
body_temp_c,
bp_systolic,
bp_diastolic,
pulse_bpm,
spo2_pct,
condition_score,
mood_score,
meal_intake_staple,
meal_intake_main,
bedtime_hm,
wake_up_hm,
memo
)
VALUES (
        %s,
        %s,
        %s,
        %s,
        %s,
        %s,
        %s,
        %s,
        %s,
        %s,
        %s,
        %s,
        %s,
        %s,
        %s
    )