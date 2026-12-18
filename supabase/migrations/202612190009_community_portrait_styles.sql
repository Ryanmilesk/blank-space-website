begin;
-- Keep the existing chat visibility, shop flag and block checks for the richer result.
create function public.bs_community_portrait_styles(members uuid[]) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(visible.key,jsonb_build_object('id',s.id,'design',s.design)),'{}'::jsonb)
  from jsonb_each_text(public.bs_community_portraits(members)) visible
  join bs_private.shop s on s.id=substring(visible.value from 6)::uuid and s.slot='portrait'
$$;
revoke all on function public.bs_community_portrait_styles(uuid[]) from public,anon,authenticated;
grant execute on function public.bs_community_portrait_styles(uuid[]) to authenticated;
notify pgrst,'reload schema';
commit;
