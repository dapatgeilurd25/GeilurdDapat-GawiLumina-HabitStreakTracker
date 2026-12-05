<?php
// Helper: database connection, JSON helpers, CORS. Never called directly.

// If someone opens this file in the browser, pretend it does not exist.
if (strpos(basename($_SERVER['SCRIPT_NAME'] ?? ''), '_') === 0) {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/_config.php';

// ---- CORS (only needed if React calls the API from another origin) ----
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && in_array($origin, ALLOWED_ORIGINS, true)) {
    header("Access-Control-Allow-Origin: $origin");
    header('Access-Control-Allow-Credentials: true');
    header('Access-Control-Allow-Headers: Content-Type');
    header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
    header('Vary: Origin');
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}
header('Content-Type: application/json; charset=utf-8');

// ---- JSON helpers ----
function json_out($data, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function json_error(int $code, string $message): void
{
    json_out(['error' => $message], $code);
}

function method_not_allowed(array $allowed): void
{
    header('Allow: ' . implode(', ', $allowed));
    json_error(405, 'Method not allowed.');
}

function read_json(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        json_error(400, 'Request body must be valid JSON.');
    }
    return $data;
}

// Never show database details to the client.
set_exception_handler(function (Throwable $e) {
    error_log($e->getMessage());
    json_error(500, APP_DEBUG ? 'Server error: ' . $e->getMessage() : 'Server error. Please try again.');
});

// ---- Database (PDO + prepared statements only) ----
function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . (DB_PORT !== '' ? ';port=' . DB_PORT : '') . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER,
            DB_PASS,
            [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES   => false,
            ]
        );
        $pdo->exec("SET time_zone = '+08:00'"); // match Asia/Manila
    }
    return $pdo;
}

// run('SELECT ... WHERE id = ?', [5]) -> always a prepared statement
function run(string $sql, array $params = []): PDOStatement
{
    $st = db()->prepare($sql);
    foreach (array_values($params) as $i => $v) {
        $type = is_int($v) ? PDO::PARAM_INT : (is_null($v) ? PDO::PARAM_NULL : PDO::PARAM_STR);
        $st->bindValue($i + 1, $v, $type);
    }
    $st->execute();
    return $st;
}