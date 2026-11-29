<?php
// Endpoint: suggested habit templates
//   GET    templates.php?q=&page=            any logged-in user (user or admin)
//   GET    templates.php?id=1
//   POST   templates.php  {name, description, suggested_target_days}   admin only
//   PUT    templates.php?id=1  {...}                                    admin only
//   DELETE templates.php?id=1                                           admin only
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

$user = require_login();

function find_template(int $id): array
{
    $t = run(
        'SELECT id, created_by, name, description, suggested_target_days, created_at
         FROM habit_templates WHERE id = ?',
        [$id]
    )->fetch();
    if (!$t) {
        json_error(404, 'Template not found.');
    }
    return $t;
}

switch ($_SERVER['REQUEST_METHOD']) {

    case 'GET':
        if (isset($_GET['id'])) {
            json_out(['template' => find_template(need_id())]);
        }

        $where  = '1 = 1';
        $params = [];
        $q = trim((string)($_GET['q'] ?? ''));
        if ($q !== '') {
            $where   .= ' AND (name LIKE ? OR description LIKE ?)';
            $params[] = "%$q%";
            $params[] = "%$q%";
        }
        $total = (int)run("SELECT COUNT(*) FROM habit_templates WHERE $where", $params)->fetchColumn();
        [$page, $per, $offset] = paginate();
        $rows = run(
            "SELECT id, created_by, name, description, suggested_target_days, created_at
             FROM habit_templates WHERE $where ORDER BY name ASC LIMIT ? OFFSET ?",
            array_merge($params, [$per, $offset])
        )->fetchAll();
        json_out(['data' => $rows, 'pagination' => page_meta($page, $per, $total)]);

    case 'POST':
        $admin  = require_role('admin');
        $d      = read_json();
        $name   = text_field($d, 'name', 100, true);
        $desc   = text_field($d, 'description', 255);
        $target = array_key_exists('suggested_target_days', $d) ? check_target_days($d['suggested_target_days']) : 7;

        run(
            'INSERT INTO habit_templates (created_by, name, description, suggested_target_days) VALUES (?, ?, ?, ?)',
            [(int)$admin['id'], $name, $desc, $target]
        );
        json_out(['template' => find_template((int)db()->lastInsertId())], 201);

    case 'PUT':
        require_role('admin');
        $id  = need_id();
        $row = find_template($id);
        $d   = read_json();

        $name   = array_key_exists('name', $d) ? text_field($d, 'name', 100, true) : $row['name'];
        $desc   = array_key_exists('description', $d) ? text_field($d, 'description', 255) : $row['description'];
        $target = array_key_exists('suggested_target_days', $d)
            ? check_target_days($d['suggested_target_days'])
            : (int)$row['suggested_target_days'];

        run(
            'UPDATE habit_templates SET name = ?, description = ?, suggested_target_days = ? WHERE id = ?',
            [$name, $desc, $target, $id]
        );
        json_out(['template' => find_template($id)]);

    case 'DELETE':
        require_role('admin');
        $id = need_id();
        find_template($id);
        run('DELETE FROM habit_templates WHERE id = ?', [$id]);
        json_out(['message' => 'Template deleted.']);

    default:
        method_not_allowed(['GET', 'POST', 'PUT', 'DELETE']);
}
