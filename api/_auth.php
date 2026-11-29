<?php
// Helper: sessions, login check, role check. Never called directly.
require_once __DIR__ . '/_db.php';

session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/',
    'httponly' => true,
    'samesite' => 'Lax',
    'secure'   => !empty($_SERVER['HTTPS']),
]);
session_start();

// The user is re-read from the database on every request, so a disabled
// account or a changed role takes effect immediately.
function current_user(): ?array
{
    static $cache = null;
    if ($cache !== null) {
        return $cache;
    }
    if (empty($_SESSION['uid'])) {
        return null;
    }
    $u = run('SELECT id, name, email, role, status FROM users WHERE id = ?', [(int)$_SESSION['uid']])->fetch();
    if (!$u || $u['status'] !== 'active') {
        $_SESSION = [];
        return null;
    }
    return $cache = $u;
}

function require_login(): array
{
    $u = current_user();
    if (!$u) {
        json_error(401, 'Please log in first.');
    }
    return $u;
}

function require_role(string ...$roles): array
{
    $u = require_login();
    if (!in_array($u['role'], $roles, true)) {
        json_error(403, 'You are not allowed to do this.');
    }
    return $u;
}

function public_user(array $u): array
{
    return [
        'id'    => (int)$u['id'],
        'name'  => $u['name'],
        'email' => $u['email'],
        'role'  => $u['role'],
    ];
}
