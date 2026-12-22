CREATE TABLE t_daily_report (
    report_id INT PRIMARY KEY,
    user_id INT NOT NULL,
    report_date DATE NOT NULL,
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- バイタル（必要に応じて NULL 許容：未測定や拒否時など）
    body_temp_c DECIMAL(4, 1),
    -- 体温（例: 36.5）
    bp_systolic INT,
    -- 収縮期血圧（最高）
    bp_diastolic INT,
    -- 拡張期血圧（最低）
    pulse_bpm INT,
    -- 脈拍（回/分）
    spo2_pct INT,
    -- SpO2（%）
    -- 体調と気持ちの申告（1〜5の5段階）
    condition_score SMALLINT NOT NULL,
    -- 体調（1:不調 〜 5:良好）
    mood_score SMALLINT NOT NULL,
    -- 気持ち（1:つらい/沈む 〜 5:穏やか/良い）
    -- 食事摂取量（0〜10の10段階、または 1〜10）
    meal_intake_10 SMALLINT NOT NULL,
    -- 食事摂取量（0:未摂取/全残 〜 10:完食）
    memo TEXT,
    -- 補足メモ（任意）
    CONSTRAINT fk_daily_report_user FOREIGN KEY (user_id) REFERENCES m_user (user_id),
    CONSTRAINT chk_condition_score CHECK (
        condition_score BETWEEN 1 AND 5
    ),
    CONSTRAINT chk_mood_score CHECK (
        mood_score BETWEEN 1 AND 5
    ),
    CONSTRAINT chk_meal_intake_10 CHECK (
        meal_intake_10 BETWEEN 0 AND 10
    )
);