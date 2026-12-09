-- Staged LG Loan Toolbox team architecture.
-- Do not apply until the migration + LO provisioning + AI authorization are reviewed together.
-- All tables are additive; existing originator/AI/CRM records are not modified.
create table public.toolbox_lo_entitlements (
 user_id uuid primary key references auth.users(id) on delete cascade,
 granted_by uuid references auth.users(id),
 created_at timestamptz not null default now()
);
create table public.toolbox_team_workspaces (
 id uuid primary key default gen_random_uuid(),
 owner_user_id uuid not null unique references auth.users(id) on delete cascade,
 name text not null check (length(trim(name)) between 2 and 120),
 created_at timestamptz not null default now()
);
create table public.toolbox_team_memberships (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.toolbox_team_workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check (role in ('processor','assistant','viewer')),
 module_keys text[] not null default array['pipeline']::text[],
 created_at timestamptz not null default now(),
 unique (workspace_id,user_id),
 check (module_keys <@ array['pipeline','post-close','realtor-partner','originator']::text[])
);
create table public.toolbox_team_invitations (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.toolbox_team_workspaces(id) on delete cascade,
 invitee_email text not null check (length(trim(invitee_email)) between 5 and 254),
 role text not null check (role in ('processor','assistant','viewer')),
 module_keys text[] not null default array['pipeline']::text[],
 status text not null default 'pending' check (status in ('pending','accepted','revoked')),
 invited_by uuid not null references auth.users(id),
 accepted_by uuid references auth.users(id),
 created_at timestamptz not null default now(),
 accepted_at timestamptz,
 check (invitee_email = lower(trim(invitee_email))),
 check (module_keys <@ array['pipeline','post-close','realtor-partner','originator']::text[])
);
create unique index toolbox_pending_team_invite on public.toolbox_team_invitations(workspace_id,invitee_email) where status='pending';
create index toolbox_memberships_by_user on public.toolbox_team_memberships(user_id);
create index toolbox_invitations_by_email on public.toolbox_team_invitations(invitee_email) where status='pending';

alter table public.toolbox_lo_entitlements enable row level security;
alter table public.toolbox_team_workspaces enable row level security;
alter table public.toolbox_team_memberships enable row level security;
alter table public.toolbox_team_invitations enable row level security;

-- Server API performs all writes only after verifying ownership or a verified invitee.
-- No direct mutation privileges are granted to browsers.
revoke all on public.toolbox_lo_entitlements, public.toolbox_team_workspaces, public.toolbox_team_memberships, public.toolbox_team_invitations from anon, authenticated;
grant select on public.toolbox_lo_entitlements, public.toolbox_team_workspaces, public.toolbox_team_memberships, public.toolbox_team_invitations to authenticated;
create policy "LO can read own entitlement" on public.toolbox_lo_entitlements for select to authenticated using (user_id=(select auth.uid()));
create policy "Owner or member reads workspaces" on public.toolbox_team_workspaces for select to authenticated using (
 owner_user_id=(select auth.uid()) or exists(select 1 from public.toolbox_team_memberships m where m.workspace_id=id and m.user_id=(select auth.uid()))
);
create policy "Owner or self reads memberships" on public.toolbox_team_memberships for select to authenticated using (
 user_id=(select auth.uid()) or exists(select 1 from public.toolbox_team_workspaces w where w.id=workspace_id and w.owner_user_id=(select auth.uid()))
);
create policy "Owner or invited email reads invitations" on public.toolbox_team_invitations for select to authenticated using (
 exists(select 1 from public.toolbox_team_workspaces w where w.id=workspace_id and w.owner_user_id=(select auth.uid()))
 or invitee_email=lower((select auth.jwt()->>'email'))
);
-- Note: invitee-email RLS lets a signed-in email view invite metadata but acceptance
-- requires a separately verified email in the server API. Do not trust JWT email alone.
