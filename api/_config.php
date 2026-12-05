<?php
// Helper: settings. Never called directly.
// No secrets are written here. Database settings come from the SAME place the
// template's db.php uses (first one found):
//   1. ../../config.php     -> created on the server (staging and live)
//   2. config.local.php     -> your laptop (not pushed to GitHub)
// Each file returns an array with db_host, db_name, db_user, db_pass.
// If neither exists, environment variables (DB_*, MYSQL_*) and then the
// XAMPP defaults (root, empty password) are used.

date_default_timezone_set('Asia/Manila');

// Set to true ONLY while fixing a deployment: the API then shows the real
// error message instead of "Server error". Keep it false normally.
defined('APP_DEBUG') || define('APP_DEBUG', true);

function cfg_env(array $names)
{
    foreach ($names as $n) {
        $v = getenv($n);
        if ($v !== false && $v !== '') {
            return $v;
        }
    }
    return null;
}

function cfg_pick(array $src, array $keys)
{
    foreach ($keys as $k) {
        if (isset($src[$k]) && $src[$k] !== '') {
            return $src[$k];
        }
    }
    return null;
}

$cfgFile = [];
foreach ([__DIR__ . '/../../config.php', __DIR__ . '/config.local.php'] as $path) {
    if (is_file($path)) {
        $r = @include $path;
        if (is_array($r)) {
            $cfgFile = (isset($r['db']) && is_array($r['db'])) ? $r['db'] : $r;
            break;
        }
    }
}

defined('DB_HOST') || define('DB_HOST', cfg_pick($cfgFile, ['db_host', 'DB_HOST', 'host']) ?? cfg_env(['DB_HOST', 'MYSQL_HOST', 'MYSQLHOST']) ?? '127.0.0.1');
defined('DB_PORT') || define('DB_PORT', cfg_pick($cfgFile, ['db_port', 'DB_PORT', 'port']) ?? cfg_env(['DB_PORT', 'MYSQL_PORT', 'MYSQLPORT']) ?? '');
defined('DB_NAME') || define('DB_NAME', cfg_pick($cfgFile, ['db_name', 'DB_NAME', 'database', 'dbname']) ?? cfg_env(['DB_NAME', 'DB_DATABASE', 'MYSQL_DATABASE', 'MYSQLDATABASE']) ?? 'geilurd_gawilumina');
defined('DB_USER') || define('DB_USER', cfg_pick($cfgFile, ['db_user', 'DB_USER', 'user', 'username']) ?? cfg_env(['DB_USER', 'DB_USERNAME', 'MYSQL_USER', 'MYSQLUSER']) ?? 'root');
defined('DB_PASS') || define('DB_PASS', cfg_pick($cfgFile, ['db_pass', 'DB_PASS', 'password', 'pass']) ?? cfg_env(['DB_PASS', 'DB_PASSWORD', 'MYSQL_PASSWORD', 'MYSQLPASSWORD', 'MYSQL_PWD']) ?? '');

// Origins allowed to call the API from a browser (Vite dev server).
define('ALLOWED_ORIGINS', ['http://localhost:5173', 'http://127.0.0.1:5173']);