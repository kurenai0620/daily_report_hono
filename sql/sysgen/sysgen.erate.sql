-- 1. 障害支援区分マスター
INSERT INTO m_support_category (support_category_id, category_name, short_name)
VALUES (1, '区分1', '区分1'),
    (2, '区分2', '区分2'),
    (3, '区分3', '区分3'),
    (4, '区分4', '区分4'),
    (5, '区分5', '区分5'),
    (6, '区分6', '区分6');
-- 2. 障害種別マスター
INSERT INTO m_disability_type (disability_type_id, type_name, certificate_type)
VALUES (1, '身体障害', '身体障害者手帳'),
    (2, '知的障害', '療育手帳'),
    (3, '精神障害', '精神障害者保健福祉手帳');
-- 3. 手帳等級マスター
INSERT INTO m_certificate_grade (
        grade_id,
        disability_type_id,
        grade_name,
        sort_order
    )
VALUES -- 身体障害者手帳（1〜7級）
    (101, 1, '1級', 1),
    (102, 1, '2級', 2),
    (103, 1, '3級', 3),
    (104, 1, '4級', 4),
    -- 療育手帳（自治体表記に合わせてA・B等を設定）
    (201, 2, 'A1（重度）', 1),
    (202, 2, 'A2（重度）', 2),
    (203, 2, 'B1（中度）', 3),
    (204, 2, 'B2（軽度）', 4),
    -- 精神障害者保健福祉手帳（1〜3級）
    (301, 3, '1級', 1),
    (302, 3, '2級', 2),
    (303, 3, '3級', 3);
-- 4. 利用者マスター
INSERT INTO m_user (user_id, user_name, support_category_id)
VALUES (1, '佐藤 太郎', 4),
    (2, '鈴木 花子', 5),
    (3, '高橋 健太', 3);
-- 5. 利用者障害情報テーブル（重複障害サンプル含む）
INSERT INTO t_user_disability (
        user_disability_id,
        user_id,
        disability_type_id,
        grade_id,
        is_primary
    )
VALUES -- 佐藤 太郎：単一障害（療育手帳 A2）
    (1, 1, 2, 202, TRUE),
    -- 鈴木 花子：重複障害（身体障害2級を主、療育手帳 A1を副として所持）
    (2, 2, 1, 102, TRUE),
    (3, 2, 2, 201, FALSE),
    -- 高橋 健太：重複障害（精神障害2級を主、身体障害3級を副として所持）
    (4, 3, 3, 302, TRUE),
    (5, 3, 1, 103, FALSE);
UPDATE t_user_disability
SET is_primary = FALSE,
    disability_type_id = 3,
    grade_id = 303
WHERE user_id = 1
    AND disability_type_id = 2;