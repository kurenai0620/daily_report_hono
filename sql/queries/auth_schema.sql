--
-- Auth schema
--
CREATE TABLE IF NOT EXISTS login_credentials (
login_id VARCHAR(100) PRIMARY KEY,
password_hash TEXT NOT NULL,
user_id INT UNIQUE REFERENCES m_user (user_id) ON DELETE CASCADE,
CONSTRAINT chk_login_credentials_identity CHECK (
    (
        login_id = 'Admin'
        AND user_id IS NULL
    )
    OR (
        login_id <> 'Admin'
        AND login_id ~ '^[1-9][0-9]*$'
        AND user_id IS NOT NULL
        AND login_id = user_id::TEXT
    )
)
)