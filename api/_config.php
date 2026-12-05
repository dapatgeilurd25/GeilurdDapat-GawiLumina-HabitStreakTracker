<?php
// Helper: settings. Never called directly.
// No secrets are written here. Order of lookup for each DB setting:
//   1) constants defined by the template's config.local.php
//   2) environment variables set by the host (DB_*, MYSQL_*)
//   3) values returned by config.local.php (if it returns an array)
//   4) XAMPP defaults (root, empty password)

date_default_timezone_set('Asia/Manila');

// Set to true ONLY while fixing a deployment: the API then shows the real
// error message instead of "Server error". Set it back to false afterwards.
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

function cfg_pick(array $src, array $keys, $default = null)
{
    foreach ($keys as $k) {
        if (isset($src[$k]) && $src[$k] !== '') {
            return $src[$k];
        }
    }
    return $default;
}

$cfgLocal = [];
$cfgFile  = __DIR__ . '/config.local.php';
if (is_file($cfgFile)) {
    $r = @include $cfgFile;
    if (is_array($r)) {
        $cfgLocal = (isset($r['db']) && is_array($r['db'])) ? $r['db'] : $r;
    }
}

defined('DB_HOST') || define('DB_HOST', cfg_env(['DB_HOST', 'MYSQL_HOST', 'MYSQLHOST']) ?? cfg_pick($cfgLocal, ['DB_HOST', 'db_host', 'host', 'hostname'], '127.0.0.1'));
defined('DB_PORT') || define('DB_PORT', cfg_env(['DB_PORT', 'MYSQL_PORT', 'MYSQLPORT']) ?? cfg_pick($cfgLocal, ['DB_PORT', 'db_port', 'port'], ''));
defined('DB_NAME') || define('DB_NAME', cfg_env(['DB_NAME', 'DB_DATABASE', 'MYSQL_DATABASE', 'MYSQLDATABASE']) ?? cfg_pick($cfgLocal, ['DB_NAME', 'db_name', 'database', 'dbname', 'name'], 'geilurd_gawilumina'));
defined('DB_USER') || define('DB_USER', cfg_env(['DB_USER', 'DB_USERNAME', 'MYSQL_USER', 'MYSQLUSER']) ?? cfg_pick($cfgLocal, ['DB_USER', 'db_user', 'user', 'username'], 'root'));
defined('DB_PASS') || define('DB_PASS', cfg_env(['DB_PASS', 'DB_PASSWORD', 'MYSQL_PASSWORD', 'MYSQLPASSWORD', 'MYSQL_PWD']) ?? cfg_pick($cfgLocal, ['DB_PASS', 'db_pass', 'password', 'pass'], ''));

// Origins allowed to call the API from a browser (Vite dev server).
define('ALLOWED_ORIGINS', ['http://localhost:5173', 'http://127.0.0.1:5173']);