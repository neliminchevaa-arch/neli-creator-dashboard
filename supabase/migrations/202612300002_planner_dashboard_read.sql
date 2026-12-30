-- V1.6.1: allow the server-only reminder worker to read only the two required columns.
-- Existing user grants and row-level security are unchanged.
grant select (user_id, data) on table public.dashboard_data to service_role;
