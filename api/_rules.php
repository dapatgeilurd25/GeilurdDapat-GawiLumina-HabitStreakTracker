<?php
// Helper: every business rule from the README lives here. Never called directly.
require_once __DIR__ . '/_db.php';

const HABIT_STATUSES = ['active', 'paused', 'archived'];
const USER_ROLES     = ['user', 'admin'];
const USER_STATUSES  = ['active', 'disabled'];
const WEEK_DAYS      = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// ---------- small input helpers ----------
function need_id(): int
{
    $id = isset($_GET['id']) ? (int)$_GET['id'] : 0;
    if ($id < 1) {
        json_error(400, 'id is required in the URL, for example ?id=1');
    }
    return $id;
}

function text_field(array $data, string $key, int $max, bool $required = false, ?string $default = null): ?string
{
    if (!array_key_exists($key, $data) || $data[$key] === null) {
        if ($required) {
            json_error(422, "$key is required.");
        }
        return $default;
    }
    if (!is_string($data[$key])) {
        json_error(422, "$key must be text.");
    }
    $v = trim($data[$key]);
    if ($required && $v === '') {
        json_error(422, "$key is required.");
    }
    if (mb_strlen($v) > $max) {
        json_error(422, "$key must be at most $max characters.");
    }
    return $v === '' ? null : $v;
}

function enum_field(array $data, string $key, array $allowed, string $default): string
{
    if (!array_key_exists($key, $data)) {
        return $default;
    }
    if (!is_string($data[$key]) || !in_array($data[$key], $allowed, true)) {
        json_error(422, "$key must be one of: " . implode(', ', $allowed) . '.');
    }
    return $data[$key];
}

function paginate(): array
{
    $page = max(1, (int)($_GET['page'] ?? 1));
    $per  = (int)($_GET['per_page'] ?? 20);
    if ($per < 1)  { $per = 20; }
    if ($per > 50) { $per = 50; }
    return [$page, $per, ($page - 1) * $per];
}

function page_meta(int $page, int $per, int $total): array
{
    return [
        'page'        => $page,
        'per_page'    => $per,
        'total'       => $total,
        'total_pages' => max(1, (int)ceil($total / $per)),
    ];
}

// ---------- RULE: target days per week must be 1 to 7 ----------
function check_target_days($v): int
{
    $n = filter_var($v, FILTER_VALIDATE_INT);
    if ($n === false || $n < 1 || $n > 7) {
        json_error(422, 'target_days_per_week must be a whole number from 1 to 7.');
    }
    return $n;
}

// ---------- RULE: check-in date must be real and not in the future ----------
function today(): string
{
    return date('Y-m-d');
}

function valid_date(string $d): bool
{
    $dt = DateTime::createFromFormat('Y-m-d', $d);
    return $dt !== false && $dt->format('Y-m-d') === $d;
}

function check_date_format($v, string $field): string
{
    if (!is_string($v) || !valid_date($v)) {
        json_error(422, "$field must be a real date in YYYY-MM-DD format.");
    }
    return $v;
}

function check_checkin_date($v): string
{
    $d = check_date_format($v, 'checkin_date');
    if ($d > today()) {
        json_error(422, 'You cannot check in for a future date.');
    }
    return $d;
}

// ---------- RULE: a user only touches their own habits ----------
// Someone else's habit gets the same 404 as a habit that does not exist.
function find_owned_habit(int $habitId, int $userId): array
{
    $h = run(
        'SELECT id, user_id, name, description, target_days_per_week, status, created_at
         FROM habits WHERE id = ? AND user_id = ?',
        [$habitId, $userId]
    )->fetch();
    if (!$h) {
        json_error(404, 'Habit not found.');
    }
    return $h;
}

// ---------- RULE: one check-in per habit per day ----------
function checkin_exists(int $habitId, string $date, int $exceptId = 0): bool
{
    $row = run(
        'SELECT id FROM checkins WHERE habit_id = ? AND checkin_date = ? AND id <> ?',
        [$habitId, $date, $exceptId]
    )->fetch();
    return (bool)$row;
}

// ---------- KEY FEATURE: current streak and longest streak ----------
// $dates = list of 'YYYY-MM-DD' strings for ONE habit.
// Current streak = run of consecutive days that ends today or yesterday (else 0).
// Longest streak = the best run of consecutive days ever.
function calc_streaks(array $dates): array
{
    $dates = array_values(array_unique($dates));
    sort($dates);
    if (!$dates) {
        return ['current' => 0, 'longest' => 0];
    }

    $longest = 1;
    $run     = 1;
    for ($i = 1; $i < count($dates); $i++) {
        $gap = (new DateTime($dates[$i - 1]))->diff(new DateTime($dates[$i]))->days;
        $run = ($gap === 1) ? $run + 1 : 1;
        if ($run > $longest) {
            $longest = $run;
        }
    }

    // $run is now the length of the run that ends on the LAST check-in date.
    $last        = end($dates);
    $daysSince   = (new DateTime($last))->diff(new DateTime(today()))->days;
    $current     = ($daysSince <= 1) ? $run : 0;

    return ['current' => $current, 'longest' => $longest];
}

// Streak info for many habits with ONE query. Returns [habit_id => [...]].
function streaks_for(array $habitIds): array
{
    $out = [];
    foreach ($habitIds as $hid) {
        $out[(int)$hid] = [
            'current_streak'     => 0,
            'longest_streak'     => 0,
            'total_checkins'     => 0,
            'checkins_this_week' => 0,
            'checked_in_today'   => false,
            'week'               => array_fill(0, 7, false), // Mon..Sun of this week
        ];
    }
    if (!$habitIds) {
        return $out;
    }

    $marks = implode(',', array_fill(0, count($habitIds), '?'));
    $rows  = run(
        "SELECT habit_id, checkin_date FROM checkins WHERE habit_id IN ($marks) ORDER BY habit_id, checkin_date",
        array_map('intval', $habitIds)
    )->fetchAll();

    $byHabit = [];
    foreach ($rows as $r) {
        $byHabit[(int)$r['habit_id']][] = $r['checkin_date'];
    }

    $weekStart = date('Y-m-d', strtotime('monday this week'));
    $today     = today();
    foreach ($byHabit as $hid => $dates) {
        $s = calc_streaks($dates);
        $week = array_fill(0, 7, false);
        foreach ($dates as $d) {
            if ($d >= $weekStart) {
                $i = (new DateTime($weekStart))->diff(new DateTime($d))->days;
                if ($i >= 0 && $i < 7) {
                    $week[$i] = true;
                }
            }
        }
        $out[$hid] = [
            'current_streak'     => $s['current'],
            'longest_streak'     => $s['longest'],
            'total_checkins'     => count($dates),
            'checkins_this_week' => count(array_filter($dates, fn($d) => $d >= $weekStart)),
            'checked_in_today'   => in_array($today, $dates, true),
            'week'               => $week,
        ];
    }
    return $out;
}

// ---------- reminder rules ----------
function normalize_time($v): string
{
    if (!is_string($v) || !preg_match('/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/', $v)) {
        json_error(422, 'remind_time must look like 19:30 (24-hour HH:MM).');
    }
    return strlen($v) === 5 ? $v . ':00' : $v;
}

function normalize_days($v): string
{
    if (is_string($v)) {
        $v = explode(',', $v);
    }
    if (!is_array($v) || !$v) {
        json_error(422, 'days_of_week must list at least one day, for example Mon,Wed,Fri.');
    }
    $picked = [];
    foreach ($v as $d) {
        $d = ucfirst(strtolower(trim((string)$d)));
        if (!in_array($d, WEEK_DAYS, true)) {
            json_error(422, 'days_of_week may only contain: ' . implode(', ', WEEK_DAYS) . '.');
        }
        $picked[$d] = true;
    }
    $ordered = array_values(array_filter(WEEK_DAYS, fn($d) => isset($picked[$d])));
    return implode(',', $ordered);
}

function check_active_flag($v): int
{
    $b = filter_var($v, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
    if ($b === null) {
        json_error(422, 'is_active must be true or false.');
    }
    return $b ? 1 : 0;
}