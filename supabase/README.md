# Supabase migrations

The production database was provisioned through the connected Supabase migration API. Applied migration versions:
- `zero_day_core_schema`
- `zero_day_rls_hardening`
- `zero_day_conversation_membership_hardening`
- `zero_day_privilege_hardening`

The authoritative executed SQL is retained in Supabase migration history. Do not replay a hand-written approximation against production. Export the exact migration source from the Supabase project before adopting CLI-managed migrations.
