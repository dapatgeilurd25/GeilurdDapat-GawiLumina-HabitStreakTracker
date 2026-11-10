## My system: GawiLumina: Habit Streak Tracker

**Developer:** Geilurd Dapat (BSIT-3B)

### The problem in my own words

Students who want to build habits like studying daily or drinking enough water lose motivation because they can't see their progress over weeks. Today they rely on memory or scattered notes, so a missed day goes unnoticed and the sense of momentum disappears. GawiLumina lets students log daily check-ins for each habit and shows their current and longest streaks, so they can see their consistency and stay motivated.

### Roles

| Role | What they can do |
| --- | --- |
| User | Log in; create, view, edit, and delete their own habits (with a target number of days per week); create, view, edit, and delete their own check-ins; create, view, edit, and delete their own reminders; view the current and longest streak of each of their habits; search, filter, and page through their habit list; start a habit from an admin-suggested template. Cannot see or change any other user's data. |
| Admin | Log in; create, view, edit, and delete user accounts; create, view, edit, and delete suggested habit templates. Does not edit users' personal habits or check-ins. |

### Resources (my database tables)

| Resource | Fields |
| --- | --- |
| users | id, name, email (unique), password_hash, role (`user` or `admin`), created_at |
| habits | id, user_id (FK → users), name, description, target_days_per_week (1 to 7), created_at |
| checkins | id, habit_id (FK → habits), user_id (FK → users), checkin_date, note, created_at, UNIQUE (habit_id, checkin_date) |
| reminders | id, habit_id (FK → habits), user_id (FK → users), remind_time, days_of_week, is_active, created_at |
| habit_templates | id, created_by (FK → users, admin), name, description, suggested_target_days, created_at |

### Key feature

The system computes the **current streak** (consecutive days ending today or yesterday) and the **longest streak** (best run ever) for each habit from its check-in dates, and it allows only **one check-in per habit per day**. This must be checked in PHP (and by the UNIQUE key in MySQL) because React can be bypassed by calling the API directly, and streak numbers must come from the server so they can't be faked.

### Rules (who can do what)

- Every PHP endpoint checks the logged-in user's session and role on the server. Visitors who are not logged in get a 401, and a wrong role gets a 403.
- A User can only read, edit, or delete rows where `user_id` matches their own account. Requests for another user's habit, check-in, or reminder are rejected with a 403 or 404.
- Only an Admin can manage user accounts and habit templates. Users can read templates but never change them.
- A check-in can only be added for a habit the user owns, and a second check-in for the same habit on the same date is rejected (the UNIQUE key and a PHP check both enforce this).
- Check-in dates cannot be in the future, and `target_days_per_week` must be between 1 and 7.
- Passwords are stored only as hashes (`password_hash` / `password_verify`), and every query uses prepared statements with `?` placeholders.
- Deleting a habit also deletes its check-ins and reminders (`ON DELETE CASCADE`), so no orphaned records remain.
- The habit list supports search and filter, and switches to pagination once there are more than 20 records.