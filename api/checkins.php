<?php
// Endpoint: check-ins (role: user only)
//   GET    checkins.php?habit_id=&from=&to=&page=   list (own check-ins only)
//   GET    checkins.php?id=1                        one check-in
//   POST   checkins.php  {habit_id, checkin_date?, note?}   (date defaults to today)
//   PUT    checkins.php?id=1  {checkin_date?, note?}
//   DELETE checkins.php?id=1
// POST / PUT / DELETE also return the habit's fresh streak numbers.
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$user = require_role('user');
$uid  = (int)$user['id'];

const CHECKIN_SELECT =
    'SELECT c.id, c.habit_id, h.name AS habit_name, c.checkin_date, c.note, c.created_at
     FROM checkins c JOIN habits h ON h.id = c.habit_id';

function find_owned_checkin(int $id, int $uid): array
{
    $c = run(CHECKIN_SELECT . ' WHERE c.id = ? AND c.user_id = ?', [$id, $uid])->fetch();
    if (!$c) {
        json_error(404, 'Check-in not found.');
    }
    return $c;
}

function streak_summary(int $habitId): array
{
    return streaks_for([$habitId])[$habitId];
}

function duplicate_checkin_error(): void
{
    json_error(409, 'You already checked in this habit for that date.');
}

switch ($_SERVER['REQUEST_METHOD']) {

    case 'GET':
        if (isset($_GET['id'])) {
            json_out(['checkin' => find_owned_checkin(need_id(), $uid)]);
        }

        $where  = 'c.user_id = ?';
        $params = [$uid];

        if (isset($_GET['habit_id']) && $_GET['habit_id'] !== '') {
            $where   .= ' AND c.habit_id = ?';
            $params[] = (int)$_GET['habit_id'];
        }
        if (!empty($_GET['from'])) {
            $where   .= ' AND c.checkin_date >= ?';
            $params[] = check_date_format($_GET['from'], 'from');
        }
        if (!empty($_GET['to'])) {
            $where   .= ' AND c.checkin_date <= ?';
            $params[] = check_date_format($_GET['to'], 'to');
        }

        $total = (int)run("SELECT COUNT(*) FROM checkins c WHERE $where", $params)->fetchColumn();
        [$page, $per, $offset] = paginate();
        $rows = run(
            CHECKIN_SELECT . " WHERE $where ORDER BY c.checkin_date DESC, c.id DESC LIMIT ? OFFSET ?",
            array_merge($params, [$per, $offset])
        )->fetchAll();

        json_out(['data' => $rows, 'pagination' => page_meta($page, $per, $total)]);

    case 'POST':
        $d       = read_json();
        $habitId = filter_var($d['habit_id'] ?? null, FILTER_VALIDATE_INT);
        if (!$habitId) {
            json_error(422, 'habit_id is required.');
        }
        find_owned_habit($habitId, $uid);                       // 404 if not the user's habit
        $date = check_checkin_date($d['checkin_date'] ?? today()); // 422 if bad or future
        $note = text_field($d, 'note', 255);
        if (checkin_exists($habitId, $date)) {                  // 409 one per habit per day
            duplicate_checkin_error();
        }

        try {
            run(
                'INSERT INTO checkins (habit_id, user_id, checkin_date, note) VALUES (?, ?, ?, ?)',
                [$habitId, $uid, $date, $note]
            );
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') { // UNIQUE key caught a race condition
                duplicate_checkin_error();
            }
            throw $e;
        }
        $newId = (int)db()->lastInsertId();
        json_out(['checkin' => find_owned_checkin($newId, $uid), 'streak' => streak_summary($habitId)], 201);

    case 'PUT':
        $id  = need_id();
        $row = find_owned_checkin($id, $uid);
        $d   = read_json();

        $date = array_key_exists('checkin_date', $d) ? check_checkin_date($d['checkin_date']) : $row['checkin_date'];
        $note = array_key_exists('note', $d) ? text_field($d, 'note', 255) : $row['note'];
        if (checkin_exists((int)$row['habit_id'], $date, $id)) {
            duplicate_checkin_error();
        }

        try {
            run('UPDATE checkins SET checkin_date = ?, note = ? WHERE id = ? AND user_id = ?', [$date, $note, $id, $uid]);
        } catch (PDOException $e) {
            if ($e->getCode() === '23000') {
                duplicate_checkin_error();
            }
            throw $e;
        }
        json_out(['checkin' => find_owned_checkin($id, $uid), 'streak' => streak_summary((int)$row['habit_id'])]);

    case 'DELETE':
        $id  = need_id();
        $row = find_owned_checkin($id, $uid);
        run('DELETE FROM checkins WHERE id = ? AND user_id = ?', [$id, $uid]);
        json_out(['message' => 'Check-in deleted.', 'streak' => streak_summary((int)$row['habit_id'])]);

    default:
        method_not_allowed(['GET', 'POST', 'PUT', 'DELETE']);
}
