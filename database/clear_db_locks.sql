-- Kill all idle transactions that might be locking the database tables
SELECT pg_terminate_backend(pid)
FROM pg_stat_activity
WHERE state IN ('idle in transaction', 'idle in transaction (aborted)')
AND pid <> pg_backend_pid();
