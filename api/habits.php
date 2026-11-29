<?php
// Endpoint: habits (role: user only)
//   GET    habits.php?q=&status=&page=&per_page=   list + search + filter + pagination
//   GET    habits.php?id=1                         one habit
//   POST   habits.php  {name, description, target_days_per_week, status, template_id?}
//   PUT    habits.php?id=1  {any of the fields}
//   DELETE habits.php?id=1                         (check-ins and reminders cascade)
// Every habit comes back with current_streak and longest_streak computed in PHP.
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$user = require_role('user');
$uid  = (int)$user['id'];

switch ($_SERVER['REQUEST_METHOD']) {

    case 'GET':
        if (isset($_GET['id'])) {
            $id = need_id();
            $h  = find_owned_habit($id, $uid);
            $s  = streaks_for([$id]);
            json_out(['habit' => $h + $s[$id]]);
        }

        $where  = 'h.user_id = ?';
        $params = [$uid];

        $q = trim((string)($_GET['q'] ?? ''));
        if ($q !== '') {
            $where   .= ' AND (h.name LIKE ? OR h.description LIKE ?)';
            $params[] = "%$q%";
            $params[] = "%$q%";
        }
        $status = (string)($_GET['status'] ?? '');
        if ($status !== '') {
            if (!in_array($status, HABIT_STATUSES, true)) {
                json_error(422, 'status must be one of: ' . implode(', ', HABIT_STATUSES) . '.');
            }
            $where   .= ' AND h.status = ?';
            $params[] = $status;
        }

        $total = (int)run("SELECT COUNT(*) FROM habits h WHERE $where", $params)->fetchColumn();
        [$page, $per, $offset] = paginate();

        $rows = run(
            "SELECT h.id, h.name, h.description, h.target_days_per_week, h.status, h.created_at
             FROM habits h WHERE $where
             ORDER BY h.created_at DESC, h.id DESC LIMIT ? OFFSET ?",
            array_merge($params, [$per, $offset])
        )->fetchAll();

        $streaks = streaks_for(array_column($rows, 'id'));
        foreach ($rows as &$r) {
            $r = $r + $streaks[(int)$r['id']];
        }
        unset($r);

        json_out(['data' => $rows, 'pagination' => page_meta($page, $per, $total)]);

    case 'POST':
        $d   = read_json();
        $tpl = null;
        if (isset($d['template_id'])) {
            $tpl = run(
                'SELECT name, description, suggested_target_days FROM habit_templates WHERE id = ?',
                [(int)$d['template_id']]
            )->fetch();
            if (!$tpl) {
                json_error(404, 'Template not found.');
            }
        }

        $name = text_field($d, 'name', 100, $tpl === null, $tpl['name'] ?? null);
        if ($name === null) {
            json_error(422, 'name is required.');
        }
        $desc   = text_field($d, 'description', 255, false, $tpl['description'] ?? null);
        $target = array_key_exists('target_days_per_week', $d)
            ? check_target_days($d['target_days_per_week'])
            : (int)($tpl['suggested_target_days'] ?? 7);
        $status = enum_field($d, 'status', HABIT_STATUSES, 'active');

        run(
            'INSERT INTO habits (user_id, name, description, target_days_per_week, status) VALUES (?, ?, ?, ?, ?)',
            [$uid, $name, $desc, $target, $status]
        );
        $newId = (int)db()->lastInsertId();
        $h = find_owned_habit($newId, $uid);
        json_out(['habit' => $h + streaks_for([$newId])[$newId]], 201);

    case 'PUT':
        $id  = need_id();
        $row = find_owned_habit($id, $uid);
        $d   = read_json();

        $name = array_key_exists('name', $d) ? text_field($d, 'name', 100, true) : $row['name'];
        $desc = array_key_exists('description', $d) ? text_field($d, 'description', 255) : $row['description'];
        $target = array_key_exists('target_days_per_week', $d)
            ? check_target_days($d['target_days_per_week'])
            : (int)$row['target_days_per_week'];
        $status = enum_field($d, 'status', HABIT_STATUSES, $row['status']);

        run(
            'UPDATE habits SET name = ?, description = ?, target_days_per_week = ?, status = ?
             WHERE id = ? AND user_id = ?',
            [$name, $desc, $target, $status, $id, $uid]
        );
        $h = find_owned_habit($id, $uid);
        json_out(['habit' => $h + streaks_for([$id])[$id]]);

    case 'DELETE':
        $id = need_id();
        find_owned_habit($id, $uid);
        run('DELETE FROM habits WHERE id = ? AND user_id = ?', [$id, $uid]);
        json_out(['message' => 'Habit deleted along with its check-ins and reminders.']);

    default:
        method_not_allowed(['GET', 'POST', 'PUT', 'DELETE']);
}
