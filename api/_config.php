<?php
// Helper: settings. Never called directly.
// No secrets are written here. On XAMPP the default MySQL user is root with
// an empty password. On a real server, set DB_* as environment variables.

date_default_timezone_set('Asia/Manila');

define('DB_HOST', getenv('DB_HOST') ?: '127.0.0.1');
define('DB_NAME', getenv('DB_NAME') ?: 'geilurd_gawilumina'); // same name as database.sql
define('DB_USER', getenv('DB_USER') ?: 'root');
define('DB_PASS', getenv('DB_PASS') !== false ? getenv('DB_PASS') : '');

// Origins allowed to call the API from a browser (Vite dev server).
define('ALLOWED_ORIGINS', ['http://localhost:5173', 'http://127.0.0.1:5173']);
