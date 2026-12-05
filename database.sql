-- =====================================================================
-- GawiLumina: Habit Streak Tracker
-- Developer: Geilurd Dapat (BSIT-3B)
-- database.sql: creates all tables and SAMPLE data only.
-- Safe to import more than once (tables are dropped and rebuilt).
--
-- Sample logins (sample data only, never use these on a real account):
--   admin@gawilumina.test   /  Admin@12345   (role: admin)
--   maria@gawilumina.test   /  User@12345    (role: user)
--   juan@gawilumina.test    /  User@12345    (role: user)
-- Passwords are stored as bcrypt hashes (made for PHP password_verify).
--
-- This file does NOT create or select a database. Import it INTO an existing,
-- empty database:
--   * Local (XAMPP): in phpMyAdmin create a database named geilurd_gawilumina,
--     click it, then Import this file.
--   * Staging / live: import it into the database the host gave you.
-- The api/ config reads the database name, user and password for you.
-- =====================================================================

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS reminders;
DROP TABLE IF EXISTS checkins;
DROP TABLE IF EXISTS habit_templates;
DROP TABLE IF EXISTS habits;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- 1. users (login + roles)
-- ---------------------------------------------------------------------
CREATE TABLE users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('user','admin') NOT NULL DEFAULT 'user',
  status        ENUM('active','disabled') NOT NULL DEFAULT 'active',
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 2. habits (CRUD resource #1)
--    Each habit belongs to ONE user (user_id).
--    The extra UNIQUE (id, user_id) lets check-ins and reminders prove
--    that the habit really belongs to the user_id they store.
-- ---------------------------------------------------------------------
CREATE TABLE habits (
  id                   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id              INT UNSIGNED NOT NULL,
  name                 VARCHAR(100) NOT NULL,
  description          VARCHAR(255) NULL,
  target_days_per_week TINYINT UNSIGNED NOT NULL DEFAULT 7,
  status               ENUM('active','paused','archived') NOT NULL DEFAULT 'active',
  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_habit_owner (id, user_id),
  KEY idx_habits_user (user_id),
  CONSTRAINT fk_habits_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT chk_habits_target
    CHECK (target_days_per_week BETWEEN 1 AND 7)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 3. checkins (CRUD resource #2)
--    UNIQUE (habit_id, checkin_date) = one check-in per habit per day.
--    Future dates are blocked in PHP (a CHECK cannot use CURDATE()).
-- ---------------------------------------------------------------------
CREATE TABLE checkins (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  habit_id     INT UNSIGNED NOT NULL,
  user_id      INT UNSIGNED NOT NULL,
  checkin_date DATE NOT NULL,
  note         VARCHAR(255) NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_checkin_habit_day (habit_id, checkin_date),
  KEY idx_checkins_user (user_id),
  CONSTRAINT fk_checkins_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_checkins_habit_owner
    FOREIGN KEY (habit_id, user_id) REFERENCES habits (id, user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 4. reminders (CRUD resource #3)
--    days_of_week example: 'Mon,Tue,Wed,Thu,Fri,Sat,Sun'
-- ---------------------------------------------------------------------
CREATE TABLE reminders (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  habit_id     INT UNSIGNED NOT NULL,
  user_id      INT UNSIGNED NOT NULL,
  remind_time  TIME NOT NULL,
  days_of_week VARCHAR(27) NOT NULL DEFAULT 'Mon,Tue,Wed,Thu,Fri,Sat,Sun',
  is_active    TINYINT(1) NOT NULL DEFAULT 1,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_reminders_user (user_id),
  KEY idx_reminders_habit (habit_id),
  CONSTRAINT fk_reminders_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_reminders_habit_owner
    FOREIGN KEY (habit_id, user_id) REFERENCES habits (id, user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- 5. habit_templates (admin-managed suggestions)
-- ---------------------------------------------------------------------
CREATE TABLE habit_templates (
  id                    INT UNSIGNED NOT NULL AUTO_INCREMENT,
  created_by            INT UNSIGNED NOT NULL,
  name                  VARCHAR(100) NOT NULL,
  description           VARCHAR(255) NULL,
  suggested_target_days TINYINT UNSIGNED NOT NULL DEFAULT 7,
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_templates_creator (created_by),
  CONSTRAINT fk_templates_creator
    FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT chk_templates_target
    CHECK (suggested_target_days BETWEEN 1 AND 7)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- =====================================================================
-- SAMPLE DATA (all of this PASSES the rules)
-- Dates are relative to today, so the streaks always make sense
-- no matter when you import.
-- =====================================================================

-- users: 1 admin, 2 normal users, 1 disabled user
INSERT INTO users (id, name, email, password_hash, role, status) VALUES
  (1, 'Admin Lumina',  'admin@gawilumina.test', '$2y$12$xOVhHw./f9hpWs3Y9nFJou2tyFU2saHkZBfWP.y3O4S2cBtj6TI26', 'admin', 'active'),
  (2, 'Maria Santos',  'maria@gawilumina.test', '$2y$12$2GORIYI87O1QSUyrDiYzFebvyK1sTwu.FfH/LUSpvNSKQokasvRH6', 'user',  'active'),
  (3, 'Juan Dela Cruz','juan@gawilumina.test',  '$2y$12$2GORIYI87O1QSUyrDiYzFebvyK1sTwu.FfH/LUSpvNSKQokasvRH6', 'user',  'active'),
  (4, 'Old Account',   'old@gawilumina.test',   '$2y$12$2GORIYI87O1QSUyrDiYzFebvyK1sTwu.FfH/LUSpvNSKQokasvRH6', 'user',  'disabled');

-- habit templates (made by the admin)
INSERT INTO habit_templates (created_by, name, description, suggested_target_days) VALUES
  (1, 'Study for 1 hour',     'Focused study time with no phone.',        5),
  (1, 'Drink 8 glasses water','Stay hydrated through the day.',           7),
  (1, 'Morning exercise',     '15 minutes of stretching or a short jog.', 4),
  (1, 'Read 10 pages',        'Read a book, not social media.',           6);

-- habits
-- Maria (user 2): three habits that show different streak situations
INSERT INTO habits (id, user_id, name, description, target_days_per_week, status) VALUES
  (1, 2, 'Study for 1 hour',      'Review lessons every day',   7, 'active'),
  (2, 2, 'Drink 8 glasses water', 'Track water intake',         7, 'active'),
  (3, 2, 'Morning jog',           'Run around the block',       4, 'paused'),
-- Juan (user 3): used to test that users cannot see each other's data
  (4, 3, 'Read 10 pages',         'Read before sleeping',       6, 'active'),
  (5, 3, 'Practice guitar',       '20 minutes a day',           5, 'active');

-- check-ins
-- Habit 1 (Maria, Study): checked in today and 3 days before = CURRENT STREAK 4.
--   An older run of 5 days (10 to 14 days ago) = LONGEST STREAK 5.
INSERT INTO checkins (habit_id, user_id, checkin_date, note) VALUES
  (1, 2, CURDATE(),                           'Chapter 3 review'),
  (1, 2, DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'Practice problems'),
  (1, 2, DATE_SUB(CURDATE(), INTERVAL 2 DAY), 'Quiz prep'),
  (1, 2, DATE_SUB(CURDATE(), INTERVAL 3 DAY), 'Notes'),
  -- 4 and 5 days ago are skipped on purpose (the streak broke)
  (1, 2, DATE_SUB(CURDATE(), INTERVAL 10 DAY), 'Old streak'),
  (1, 2, DATE_SUB(CURDATE(), INTERVAL 11 DAY), 'Old streak'),
  (1, 2, DATE_SUB(CURDATE(), INTERVAL 12 DAY), 'Old streak'),
  (1, 2, DATE_SUB(CURDATE(), INTERVAL 13 DAY), 'Old streak'),
  (1, 2, DATE_SUB(CURDATE(), INTERVAL 14 DAY), 'Old streak');

-- Habit 2 (Maria, Water): last check-in was YESTERDAY, none today yet.
--   Current streak is still alive = 2. Longest = 2.
INSERT INTO checkins (habit_id, user_id, checkin_date, note) VALUES
  (2, 2, DATE_SUB(CURDATE(), INTERVAL 1 DAY), '8 glasses'),
  (2, 2, DATE_SUB(CURDATE(), INTERVAL 2 DAY), '8 glasses'),
  (2, 2, DATE_SUB(CURDATE(), INTERVAL 4 DAY), 'Missed 3 days ago');

-- Habit 3 (Maria, Jog): last check-in was 5 days ago = CURRENT STREAK 0.
--   Longest = 2.
INSERT INTO checkins (habit_id, user_id, checkin_date, note) VALUES
  (3, 2, DATE_SUB(CURDATE(), INTERVAL 5 DAY), '2 km'),
  (3, 2, DATE_SUB(CURDATE(), INTERVAL 6 DAY), '2 km');

-- Habit 4 (Juan, Read): 3 days in a row ending today = CURRENT STREAK 3.
INSERT INTO checkins (habit_id, user_id, checkin_date, note) VALUES
  (4, 3, CURDATE(),                           'Pages 1-10'),
  (4, 3, DATE_SUB(CURDATE(), INTERVAL 1 DAY), 'Pages 11-20'),
  (4, 3, DATE_SUB(CURDATE(), INTERVAL 2 DAY), 'Pages 21-30');

-- Habit 5 (Juan, Guitar): no check-ins yet = streak 0 / 0.

-- reminders
INSERT INTO reminders (habit_id, user_id, remind_time, days_of_week, is_active) VALUES
  (1, 2, '19:00:00', 'Mon,Tue,Wed,Thu,Fri,Sat,Sun', 1),
  (2, 2, '10:00:00', 'Mon,Tue,Wed,Thu,Fri',         1),
  (3, 2, '06:00:00', 'Mon,Wed,Fri,Sat',             0),
  (4, 3, '21:30:00', 'Mon,Tue,Wed,Thu,Fri,Sat',     1);

-- =====================================================================
-- RULE TESTS THAT SHOULD FAIL
-- These are commented out so the import runs with no errors.
-- To test a rule: copy ONE statement, run it in the phpMyAdmin SQL tab,
-- and confirm you get the error written next to it.
-- =====================================================================

-- FAIL 1: Second check-in for the same habit on the same day.
--   (habit 1 already has a check-in today)
--   Expected: #1062 Duplicate entry ... for key 'uq_checkin_habit_day'
-- INSERT INTO checkins (habit_id, user_id, checkin_date, note)
-- VALUES (1, 2, CURDATE(), 'Duplicate check-in');

-- FAIL 2: Check-in for a habit the user does not own.
--   (habit 4 belongs to Juan, user 2 is Maria)
--   Expected: #1452 Cannot add or update a child row: a foreign key constraint fails
-- INSERT INTO checkins (habit_id, user_id, checkin_date, note)
-- VALUES (4, 2, CURDATE(), 'Maria writing on Juan''s habit');

-- FAIL 3: Target days per week outside 1 to 7.
--   Expected: CONSTRAINT chk_habits_target failed (#4025 on MariaDB, #3819 on MySQL)
-- INSERT INTO habits (user_id, name, target_days_per_week)
-- VALUES (2, 'Impossible habit', 9);

-- FAIL 4: Two accounts with the same email.
--   Expected: #1062 Duplicate entry ... for key 'uq_users_email'
-- INSERT INTO users (name, email, password_hash, role)
-- VALUES ('Fake Maria', 'maria@gawilumina.test', 'x', 'user');

-- FAIL 5: A role that does not exist.
--   Expected: error "Data truncated for column 'role'" (strict mode)
-- INSERT INTO users (name, email, password_hash, role)
-- VALUES ('Hacker', 'hacker@gawilumina.test', 'x', 'superadmin');

-- FAIL 6: Habit that belongs to a user that does not exist.
--   Expected: #1452 Cannot add or update a child row: a foreign key constraint fails
-- INSERT INTO habits (user_id, name, target_days_per_week)
-- VALUES (999, 'Ghost habit', 3);

-- NOT A DATABASE RULE (PHP must block these, so test them through the API):
--   * A check-in dated in the future (tomorrow or later).
--   * A user reading or editing another user's habit, check-in, or reminder.
--   * A normal user calling an admin-only endpoint (users, templates).

-- ---------------------------------------------------------------------
-- QUICK CHECKS (run after the import)
-- ---------------------------------------------------------------------
-- Cascade test: deleting Juan's habit 5 must also delete its reminders/check-ins.
-- DELETE FROM habits WHERE id = 5;
-- SELECT COUNT(*) FROM checkins WHERE habit_id = 5;   -- expect 0