<?php
// Endpoint: login / who am I / logout
//   POST   auth.php   {email, password}  -> log in
//   GET    auth.php                      -> current user
//   DELETE auth.php                      -> log out
require_once __DIR__ . '/_auth.php';
require_once __DIR__ . '/_rules.php';

switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        json_out(['user' => public_user(require_login())]);

    case 'POST':
        $d     = read_json();
        $email = strtolower(trim((string)($d['email'] ?? '')));
        $pass  = (string)($d['password'] ?? '');
        if ($email === '' || $pass === '') {
            json_error(422, 'Email and password are required.');
        }
        $u = run('SELECT id, name, email, password_hash, role, status FROM users WHERE email = ?', [$email])->fetch();
        if (!$u || !password_verify($pass, $u['password_hash'])) {
            json_error(401, 'Invalid email or password.');
        }
        if ($u['status'] !== 'active') {
            json_error(403, 'This account is disabled. Please contact the admin.');
        }
        session_regenerate_id(true);
        $_SESSION['uid'] = (int)$u['id'];
        json_out(['user' => public_user($u)]);

    case 'DELETE':
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $p = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
        }
        session_destroy();
        json_out(['message' => 'Logged out.']);

    default:
        method_not_allowed(['GET', 'POST', 'DELETE']);
}
