<?php
// Endpoint: user accounts (role: admin only)
//   GET    users.php?q=&role=&status=&page=
//   GET    users.php?id=1
//   POST   users.php  {name, email, password, role?, status?}
//   PUT    users.php?id=1  {name?, email?, password?, role?, status?}
//   DELETE users.php?id=1   (also deletes that user's habits, check-ins, reminders)
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$admin   = require_role('admin');
$adminId = (int)$admin['id'];

function find_user(int $id): array
{
    $u = run('SELECT id, name, email, role, status, created_at FROM users WHERE id = ?', [$id])->fetch();
    if (!$u) {
        json_error(404, 'User not found.');
    }
    return $u;
}

function check_email($v, int $exceptId = 0): string
{
    if (!is_string($v)) {
        json_error(422, 'email is required.');
    }
    $email = strtolower(trim($v));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 150) {
        json_error(422, 'email must be a valid email address.');
    }
    if (run('SELECT id FROM users WHERE email = ? AND id <> ?', [$email, $exceptId])->fetch()) {
        json_error(409, 'That email is already used by another account.');
    }
    return $email;
}

function check_password($v): string
{
    if (!is_string($v) || strlen($v) < 8) {
        json_error(422, 'password must be at least 8 characters.');
    }
    return password_hash($v, PASSWORD_DEFAULT);
}

switch ($_SERVER['REQUEST_METHOD']) {

    case 'GET':
        if (isset($_GET['id'])) {
            json_out(['user' => find_user(need_id())]);
        }

        $where  = '1 = 1';
        $params = [];
        $q = trim((string)($_GET['q'] ?? ''));
        if ($q !== '') {
            $where   .= ' AND (name LIKE ? OR email LIKE ?)';
            $params[] = "%$q%";
            $params[] = "%$q%";
        }
        foreach (['role' => USER_ROLES, 'status' => USER_STATUSES] as $col => $allowed) {
            $val = (string)($_GET[$col] ?? '');
            if ($val !== '') {
                if (!in_array($val, $allowed, true)) {
                    json_error(422, "$col must be one of: " . implode(', ', $allowed) . '.');
                }
                $where   .= " AND $col = ?";   // $col comes from the fixed list above, never from the client
                $params[] = $val;
            }
        }

        $total = (int)run("SELECT COUNT(*) FROM users WHERE $where", $params)->fetchColumn();
        [$page, $per, $offset] = paginate();
        $rows = run(
            "SELECT id, name, email, role, status, created_at FROM users
             WHERE $where ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?",
            array_merge($params, [$per, $offset])
        )->fetchAll();
        json_out(['data' => $rows, 'pagination' => page_meta($page, $per, $total)]);

    case 'POST':
        $d      = read_json();
        $name   = text_field($d, 'name', 100, true);
        $email  = check_email($d['email'] ?? null);
        $hash   = check_password($d['password'] ?? null);
        $role   = enum_field($d, 'role', USER_ROLES, 'user');
        $status = enum_field($d, 'status', USER_STATUSES, 'active');

        run(
            'INSERT INTO users (name, email, password_hash, role, status) VALUES (?, ?, ?, ?, ?)',
            [$name, $email, $hash, $role, $status]
        );
        json_out(['user' => find_user((int)db()->lastInsertId())], 201);

    case 'PUT':
        $id  = need_id();
        $row = find_user($id);
        $d   = read_json();

        $name   = array_key_exists('name', $d) ? text_field($d, 'name', 100, true) : $row['name'];
        $email  = array_key_exists('email', $d) ? check_email($d['email'], $id) : $row['email'];
        $role   = enum_field($d, 'role', USER_ROLES, $row['role']);
        $status = enum_field($d, 'status', USER_STATUSES, $row['status']);

        // RULE: an admin cannot lock themselves out.
        if ($id === $adminId && ($role !== 'admin' || $status !== 'active')) {
            json_error(409, 'You cannot remove your own admin role or disable your own account.');
        }

        run(
            'UPDATE users SET name = ?, email = ?, role = ?, status = ? WHERE id = ?',
            [$name, $email, $role, $status, $id]
        );
        if (array_key_exists('password', $d)) {
            run('UPDATE users SET password_hash = ? WHERE id = ?', [check_password($d['password']), $id]);
        }
        json_out(['user' => find_user($id)]);

    case 'DELETE':
        $id = need_id();
        find_user($id);
        if ($id === $adminId) {
            json_error(409, 'You cannot delete your own account.');
        }
        run('DELETE FROM users WHERE id = ?', [$id]);
        json_out(['message' => 'User deleted along with their habits, check-ins and reminders.']);

    default:
        method_not_allowed(['GET', 'POST', 'PUT', 'DELETE']);
}
