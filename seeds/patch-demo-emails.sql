-- Point demo accounts at browser-friendly emails (avoid .local TLD validation)
UPDATE users SET email = 'driver@drivewave.app' WHERE email = 'driver@drivewave.local';
UPDATE users SET email = 'admin@drivewave.app' WHERE email = 'admin@drivewave.local';
