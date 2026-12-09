# Pipeline Manager activation gate (development branch)

## What is committed
- Staged, unapplied `docs/team-workspace-schema.sql` (LO entitlements/workspaces/memberships/invitations)
- Staged, unapplied `docs/pipeline-workspace-schema.sql` (workspace-scoped loans and append-only log)
- `app/api/pipeline/route.ts` (authenticated API with workspace/module checks and owner/processor/assistant/viewer roles)
- Client UI loads persisted data when schemas exist; otherwise shows labeled fictional demo data.
- Separate agent-facing progress report, internal printable pipeline report, deadline indicators, funded handoff/export.

## Must complete before activating real customer data
1. Create a dedicated test Supabase project (not the existing production project) and apply both reviewed SQL scripts there first.
2. Verify LO provisioning/entitlements and workspace creation for each loan officer. Do not rely on user-supplied or unverified JWT metadata for authorization.
3. Test viewer read-only access, processor/assistant write access, module-key restrictions, membership removal, invitation acceptance/revocation, and multiple workspaces per staff member.
4. Fix invitation acceptance to be atomic and ensure no acceptance after revocation.
5. Verify API isolation with two LOs and one shared processor: each workspace only returns its own loans and notes. Test guessed IDs and cross-workspace mutation rejection.
6. Verify activity entries are immutable to ordinary callers, with user ID and server timestamp set by the API/database; consider DB triggers to prevent edits. Confirm funded exports stay within authorized workspace.
7. Add server-side LO entitlement checks to *every* Toolbox AI API route before staff sign-in is enabled. Staff must not access AI via forged API requests.
8. Replace UUID displays with authorized team-member display names; bind selected processor to membership rather than free-text.
9. Resolve error behavior: do not offer demo data on an unexpected API failure when production records could exist; ensure test/production readiness and outage banners are explicit.
10. Check Vercel environment separation, back up live database, apply reviewed migrations under an approved release plan, test again, and only then consider production promotion.

## Current state
No migration has been applied; no real loan data or user accounts have been migrated. The dev preview is not a production-ready shared database.
