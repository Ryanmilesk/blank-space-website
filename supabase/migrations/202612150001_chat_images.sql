begin;
alter table bs_private.admins add column is_leader boolean not null default false;
create unique index bs_single_leader on bs_private.admins(is_leader) where is_leader;
create function public.bs_is_leader() returns boolean language sql stable security definer set search_path='' as $$
 select public.bs_is_admin() and exists(select from bs_private.admins where id=auth.uid() and is_leader)
$$;
revoke all on function public.bs_is_leader() from public,anon;
grant execute on function public.bs_is_leader() to authenticated;

alter table public.bs_posts add column image_path text,
 drop constraint bs_posts_body_check,
 add constraint bs_posts_body_check check (
   length(trim(body)) <= 1200 and (length(trim(body)) > 0 or image_path is not null)
 ),
 add constraint bs_chat_image check (image_path is null or
   (kind='chat' and image_path ~ '^[0-9a-f-]{36}[.](jpg|png|webp|gif)$'));
grant insert(image_path) on public.bs_posts to authenticated;
create unique index bs_one_image_post on public.bs_posts(image_path) where image_path is not null;
create policy bs_image_publish on public.bs_posts as restrictive for insert to authenticated
 with check (image_path is null or public.bs_is_leader());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('bs-chat','bs-chat',false,5242880,array['image/jpeg','image/png','image/webp','image/gif']);
create policy bs_chat_upload on storage.objects for insert to authenticated
 with check (bucket_id='bs-chat' and public.bs_is_leader()
   and name ~ '^[0-9a-f-]{36}[.](jpg|png|webp|gif)$');
-- The existing post read policy also filters removed posts and suspended viewers.
create policy bs_chat_view on storage.objects for select to authenticated
 using (bucket_id='bs-chat' and (public.bs_is_leader() or
   exists(select from public.bs_posts p where p.image_path=storage.objects.name)));
create policy bs_chat_discard on storage.objects for delete to authenticated
 using (bucket_id='bs-chat' and public.bs_is_leader() and
   not exists(select from public.bs_posts p where p.image_path=storage.objects.name));
commit;
