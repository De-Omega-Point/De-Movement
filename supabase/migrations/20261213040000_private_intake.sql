create table public.dm_intakes (
 id uuid primary key default gen_random_uuid(),
 coach_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
 token_hash text unique not null check(token_hash ~ '^[a-f0-9]{64}$'),
 expires_at timestamptz not null default now()+interval '7 days',
 submitted_at timestamptz,
 answers jsonb,
 consent_version text,
 notified_at timestamptz,
 check ((submitted_at is null and answers is null and consent_version is null)
 or (submitted_at is not null and submitted_at<expires_at and answers is not null
 and jsonb_typeof(answers)='object' and answers @> '{"consent":true}' and consent_version is not distinct from 'email-v2'))
);
create index dm_intakes_inbox on public.dm_intakes(coach_id,submitted_at desc);
alter table public.dm_intakes enable row level security;
revoke all on public.dm_intakes from public, anon, authenticated;
grant insert(token_hash), select(id,coach_id,submitted_at,answers,notified_at,expires_at) on public.dm_intakes to authenticated;
grant select,update on public.dm_intakes to service_role;
create policy coach_issue on public.dm_intakes for insert to authenticated
 with check(coach_id=(select auth.uid()) and (select private.dm_account_active()) and (select private.dm_current_role())='coach');
create policy coach_inbox on public.dm_intakes for select to authenticated
 using(coach_id=(select auth.uid()) and (select private.dm_account_active()) and (select private.dm_current_role())='coach');

-- The edge function supplies only a digest. Never use the raw invitation in a query URL.
create function public.dm_receive_intake(digest_hex text, response_body jsonb, expected_coach uuid)
returns table(reference_id uuid,owner_id uuid)
language sql security invoker set search_path='' as $$
 update public.dm_intakes i set answers=response_body, submitted_at=now(),consent_version='email-v2'
 where i.coach_id=expected_coach and i.token_hash=digest_hex and i.submitted_at is null and i.expires_at>now()
 and exists(select 1 from public.profiles p where p.id=i.coach_id and p.role='coach' and p.account_status='active')
 returning i.id,i.coach_id
$$;
revoke all on function public.dm_receive_intake(text,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.dm_receive_intake(text,jsonb,uuid) to service_role;
