-- 1. 障害支援区分マスター
CREATE TABLE m_support_category (
    support_category_id INT PRIMARY KEY,
    category_name VARCHAR(50) NOT NULL,
    short_name VARCHAR(20) NOT NULL
);
-- 2. 障害種別マスター
CREATE TABLE m_disability_type (
    disability_type_id INT PRIMARY KEY,
    type_name VARCHAR(50) NOT NULL,
    certificate_type VARCHAR(50) NOT NULL
);
-- 3. 手帳等級マスター
CREATE TABLE m_certificate_grade (
    grade_id INT PRIMARY KEY,
    disability_type_id INT NOT NULL,
    grade_name VARCHAR(30) NOT NULL,
    sort_order INT NOT NULL,
    CONSTRAINT fk_grade_disability_type FOREIGN KEY (disability_type_id) REFERENCES m_disability_type (disability_type_id),
    CONSTRAINT uq_grade_disability_grade UNIQUE (disability_type_id, grade_id)
);
-- 4. 利用者マスター
CREATE TABLE m_user (
    user_id INT PRIMARY KEY,
    user_name VARCHAR(100) NOT NULL,
    support_category_id INT NOT NULL,
    CONSTRAINT fk_user_support_category FOREIGN KEY (support_category_id) REFERENCES m_support_category (support_category_id)
);
-- 5. 利用者障害情報テーブル（中間テーブル）
CREATE TABLE t_user_disability (
    user_disability_id INT PRIMARY KEY,
    user_id INT NOT NULL,
    disability_type_id INT NOT NULL,
    grade_id INT NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_user_disability_user FOREIGN KEY (user_id) REFERENCES m_user (user_id),
    CONSTRAINT fk_user_disability_type FOREIGN KEY (disability_type_id) REFERENCES m_disability_type (disability_type_id),
    CONSTRAINT fk_user_disability_grade FOREIGN KEY (grade_id) REFERENCES m_certificate_grade (grade_id),
    CONSTRAINT fk_user_disability_type_grade FOREIGN KEY (disability_type_id, grade_id) REFERENCES m_certificate_grade (disability_type_id, grade_id),
    CONSTRAINT uq_user_disability_pair UNIQUE (user_id, disability_type_id)
);
-- 6. 利用者日報テーブル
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
    spo2_pct DECIMAL(4, 1),
    -- SpO2（%）
    -- 体調と気持ちの申告（1〜5の5段階）
    condition_score SMALLINT NOT NULL default 3,
    -- 体調（1:不調 〜 5:良好）
    mood_score SMALLINT NOT NULL default 3,
    -- 気持ち（1:つらい/沈む 〜 5:穏やか/良い）
    -- 食事摂取量（0〜10の10段階、または 1〜10）
    meal_intake_staple SMALLINT NOT NULL default 0,
    -- 主食事摂取量（0:未摂取/全残 〜 10:完食）
    meal_intake_main SMALLINT NOT NULL default 0,
    -- 主菜事摂取量（0:未摂取/全残 〜 10:完食）
    -- 就寝・起床時刻（任意）
    bedtime_hm TIME,
    -- 就寝時刻（HH:MM）
    wake_up_hm TIME,
    -- 起床時刻（HH:MM）
    hospital_visits DATE,
    -- 通院（任意）
    memo TEXT,
    -- 補足メモ（任意）
    CONSTRAINT fk_daily_report_user FOREIGN KEY (user_id) REFERENCES m_user (user_id),
    CONSTRAINT chk_condition_score CHECK (
        condition_score BETWEEN 1 AND 5
    ),
    CONSTRAINT chk_mood_score CHECK (
        mood_score BETWEEN 1 AND 5
    ),
    CONSTRAINT chk_meal_intake_staple CHECK (
        meal_intake_staple BETWEEN 0 AND 10
    ),
    CONSTRAINT chk_meal_intake_main CHECK (
        meal_intake_main BETWEEN 0 AND 10
    )
);