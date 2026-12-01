-- Item photos: a private Storage bucket and who may use it.
-- Run once in the Supabase SQL editor BEFORE deploying the app version that
-- uploads photos (the current app doesn't use the bucket, so it's safe early).
-- Safe to run twice.

-- =========================================================================
-- ITEM PHOTOS
-- A private Storage bucket: photos are only reachable by members of the
-- household they belong to, through expiring signed links. Each file sits
-- in a folder named after its household (`<household_id>/<random>.webp`),
-- which is what the policies check. items.photo_url holds that path.
-- The app shrinks photos before upload (≤1280px, WebP, or JPEG on Safari);
-- the size and type limits here keep anything else out.
-- =========================================================================
-- The folder name is compared as text, not cast to uuid: a cast would throw
-- on any non-uuid path (other buckets included) instead of just not matching.
create or replace function my_household_ids()
returns setof text as $$
  select household_id::text from household_members where user_id = auth.uid();
$$ language sql stable security definer set search_path = public;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-photos', 'item-photos', false, 1048576, array['image/webp', 'image/jpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "members can view item photos" on storage.objects;
drop policy if exists "members can upload item photos" on storage.objects;
drop policy if exists "members can delete item photos" on storage.objects;

create policy "members can view item photos"
  on storage.objects for select
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] in (select my_household_ids()));
create policy "members can upload item photos"
  on storage.objects for insert
  with check (bucket_id = 'item-photos' and (storage.foldername(name))[1] in (select my_household_ids()));
create policy "members can delete item photos"
  on storage.objects for delete
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] in (select my_household_ids()));
