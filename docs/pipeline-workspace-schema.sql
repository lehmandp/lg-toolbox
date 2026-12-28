-- STAGED ONLY — not applied to Supabase. Review with workspace/team migration first.
-- Pipeline Manager stores operational files per LO workspace; Loan Pilot remains separate.
create table public.toolbox_pipeline_loans (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.toolbox_team_workspaces(id) on delete cascade,
 borrower text not null check (length(trim(borrower)) between 1 and 120),
 amount numeric(14,2) not null default 0 check (amount >= 0),
 loan_type text not null default 'VA',
 purpose text not null default 'Purchase' check (purpose in ('Purchase','Refi')),
 processor text not null default '',
 status text not null default 'Submitted' check (status in ('Submitted','Conditionally Approved','Resubmitted','Clear to Close','Docs Out','Docs Signed','Funded','Cancelled')),
 locked boolean not null default false,
 lock_exp date,
 submitted date,
 approval date,
 closing date,
 contingency_removal date,
 funded_date date,
 appraisal_ordered boolean not null default false,
 appraisal_received boolean not null default false,
 title_ordered boolean not null default false,
 title_received boolean not null default false,
 termite_report_received boolean not null default false,
 termite_completion_received boolean not null default false,
 hazard_insurance_ordered boolean not null default false,
 hazard_insurance_complete boolean not null default false,
 notes text not null default '' check(length(notes) <= 2500),
 handoff_complete boolean not null default false,
 handoff_by uuid references auth.users(id),
 handoff_at timestamptz,
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default now(),
 check ((handoff_complete = false) or status = 'Funded')
);
create index toolbox_pipeline_loans_workspace_status on public.toolbox_pipeline_loans(workspace_id,status,closing);
create table public.toolbox_pipeline_activity (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.toolbox_team_workspaces(id) on delete cascade,
 loan_id uuid not null references public.toolbox_pipeline_loans(id) on delete cascade,
 author_user_id uuid not null references auth.users(id),
 author_name text not null check (length(trim(author_name)) between 1 and 254),
 content text not null check (length(trim(content)) between 1 and 4000),
 created_at timestamptz not null default now()
);
create index toolbox_pipeline_activity_by_loan on public.toolbox_pipeline_activity(workspace_id,loan_id,created_at desc);
-- Immutable append-only activity; no UPDATE/DELETE API routes.
alter table public.toolbox_pipeline_loans enable row level security;
alter table public.toolbox_pipeline_activity enable row level security;
revoke all on public.toolbox_pipeline_loans, public.toolbox_pipeline_activity from anon,authenticated;
-- Access only via authenticated Next.js API which checks owner/membership/module before using service-role.
-- Intentionally no authenticated RLS policies: direct Data API access must return nothing.
-- Verify service-role schema exposure and run integration tests in a separate Supabase test project
-- before applying to the existing production DB.
