-- SkillLoop security fix
-- Run once in Supabase Dashboard > SQL Editor.

-- 1. New requests must start as "pending" and must point at the real listing owner.
begin;
alter policy "Students can send exchange requests" on public.skill_exchange_requests
with check (
  auth.uid() = sender_id and sender_id <> receiver_id and status = 'pending'
  and exists (select 1 from public.skill_listings l
    where l.id = skill_exchange_requests.listing_id
      and l.user_id = skill_exchange_requests.receiver_id));

-- 2. The receiver may only change the status, never who sent the request.
revoke update on public.skill_exchange_requests from anon, authenticated;
grant update (status, updated_at) on public.skill_exchange_requests to authenticated;
commit;

-- 3. One listing per student for the same skill pair.
-- If this fails, remove the duplicate listings first.
create unique index if not exists skill_listings_no_duplicates
on public.skill_listings
(user_id, lower(trim(teach_skill)), lower(trim(learn_skill)));
