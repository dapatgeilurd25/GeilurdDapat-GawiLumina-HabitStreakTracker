<?php
// Endpoint: reminders (role: user only)
//   GET    reminders.php?habit_id=&page=
//   GET    reminders.php?id=1
//   POST   reminders.php  {habit_id, remind_time:"19:30", days_of_week:["Mon","Wed"], is_active:true}
//   PUT    reminders.php?id=1  {remind_time?, days_of_week?, is_active?}
//   DELETE reminders.php?id=1
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$user = require_role('user');
$uid  = (int)$user['id'];

const REMINDER_SELECT =
    'SELECT r.id, r.habit_id, h.name AS habit_name, r.remind_time, r.days_of_week, r.is_active, r.created_at
     FROM reminders r JOIN habits h ON h.id = r.habit_id';

function find_owned_reminder(int $id, int $uid): array
{
    $r = run(REMINDER_SELECT . ' WHERE r.id = ? AND r.user_id = ?', [$id, $uid])->fetch();
    if (!$r) {
        json_error(404, 'Reminder not found.');
    }
    return $r;
}

switch ($_SERVER['REQUEST_METHOD']) {

    case 'GET':
        if (isset($_GET['id'])) {
            json_out(['reminder' => find_owned_reminder(need_id(), $uid)]);
        }

        $where  = 'r.user_id = ?';
        $params = [$uid];
        if (isset($_GET['habit_id']) && $_GET['habit_id'] !== '') {
            $where   .= ' AND r.habit_id = ?';
            $params[] = (int)$_GET['habit_id'];
        }

        $total = (int)run("SELECT COUNT(*) FROM reminders r WHERE $where", $params)->fetchColumn();
        [$page, $per, $offset] = paginate();
        $rows = run(
            REMINDER_SELECT . " WHERE $where ORDER BY r.remind_time ASC, r.id ASC LIMIT ? OFFSET ?",
            array_merge($params, [$per, $offset])
        )->fetchAll();

        json_out(['data' => $rows, 'pagination' => page_meta($page, $per, $total)]);

    case 'POST':
        $d       = read_json();
        $habitId = filter_var($d['habit_id'] ?? null, FILTER_VALIDATE_INT);
        if (!$habitId) {
            json_error(422, 'habit_id is required.');
        }
        find_owned_habit($habitId, $uid); // 404 if not the user's habit
        if (!array_key_exists('remind_time', $d)) {
            json_error(422, 'remind_time is required.');
        }
        $time   = normalize_time($d['remind_time']);
        $days   = array_key_exists('days_of_week', $d) ? normalize_days($d['days_of_week']) : implode(',', WEEK_DAYS);
        $active = array_key_exists('is_active', $d) ? check_active_flag($d['is_active']) : 1;

        run(
            'INSERT INTO reminders (habit_id, user_id, remind_time, days_of_week, is_active) VALUES (?, ?, ?, ?, ?)',
            [$habitId, $uid, $time, $days, $active]
        );
        json_out(['reminder' => find_owned_reminder((int)db()->lastInsertId(), $uid)], 201);

    case 'PUT':
        $id  = need_id();
        $row = find_owned_reminder($id, $uid);
        $d   = read_json();

        $time   = array_key_exists('remind_time', $d) ? normalize_time($d['remind_time']) : $row['remind_time'];
        $days   = array_key_exists('days_of_week', $d) ? normalize_days($d['days_of_week']) : $row['days_of_week'];
        $active = array_key_exists('is_active', $d) ? check_active_flag($d['is_active']) : (int)$row['is_active'];

        run(
            'UPDATE reminders SET remind_time = ?, days_of_week = ?, is_active = ? WHERE id = ? AND user_id = ?',
            [$time, $days, $active, $id, $uid]
        );
        json_out(['reminder' => find_owned_reminder($id, $uid)]);

    case 'DELETE':
        $id = need_id();
        find_owned_reminder($id, $uid);
        run('DELETE FROM reminders WHERE id = ? AND user_id = ?', [$id, $uid]);
        json_out(['message' => 'Reminder deleted.']);

    default:
        method_not_allowed(['GET', 'POST', 'PUT', 'DELETE']);
}
