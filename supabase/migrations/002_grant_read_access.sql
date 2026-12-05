-- =============================================================================
-- MeowDoro - fix: let logged-in players READ their own rows.
-- Newer Supabase projects don't grant table access automatically, so this
-- must be explicit. Row level security still limits each player to their
-- OWN profile/sessions, and they still cannot write to either table.
-- Run once in Supabase: SQL Editor -> New query -> Run.
-- =============================================================================

grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select on public.focus_sessions to authenticated;
