-- Increase free tier max session to 60 minutes

UPDATE subscription_plans SET max_session_minutes = 60, updated_at = datetime('now') WHERE code = 'free';

UPDATE user_entitlements
SET max_session_minutes = 60, updated_at = datetime('now')
WHERE premium_status = 'free' AND max_session_minutes < 60;
