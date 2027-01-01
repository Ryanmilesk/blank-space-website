> Maintenance note · 2027-01-01: production migration history confirms
> `control_center`, `control_studios`, `control_report_cases` and
> `control_query_qualification` are installed. The “NOT applied” paragraph below
> is historical, **not** an instruction to reapply them. Inspect live migration
> history before any change. Use [OWNER_QUICKSTART.md](OWNER_QUICKSTART.md) for the
> existing site; the incomplete old fixture foundation is not a clean restore plan.

# Control Center database additions

202612280005 creates private operator assignment, setting drafts/history and fresh
MFA-gated APIs. 006 adds private asset revisions, upload tickets and founder review
leases plus one scoped Storage INSERT policy. 007 adds report provenance/case
leases/escalations and membership-checked project reporting. All private tables
use RLS with no direct anon/authenticated grants; no destructive record migrations
or founder-role changes. Apply in order only after verifying installed versions.
These three were NOT applied this session (Supabase confirmation expired). Review
CONTROL_CENTER_PLAN.md before staging the inactive immutable account assignment.
Existing database setup and migration instructions remain in DEPLOYMENT_GUIDE.md.
