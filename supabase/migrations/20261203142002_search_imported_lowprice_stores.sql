create or replace function public.lowprice_areas()
returns jsonb language sql stable security invoker set search_path='' as $$
  select coalesce(jsonb_agg(area order by area),'[]'::jsonb)
  from (select distinct area from public.lowprice_stores) a;
$$;
create or replace function public.lowprice_find_stores(p_term text, p_id integer)
returns table(store_id integer,store_name text,area text)
language sql stable security invoker set search_path='' as $$
  select s.store_id,s.store_name,s.area from public.lowprice_stores s
  where case when p_id is not null then s.store_id=p_id
    else strpos(lower(normalize(s.store_name || ' ' || s.area,NFKC)),lower(normalize(left(trim(p_term),80),NFKC)))>0 end
  order by s.area,s.store_name,s.store_id limit 20;
$$;
revoke all on function public.lowprice_areas(), public.lowprice_find_stores(text,integer) from public,anon,authenticated;
grant execute on function public.lowprice_areas(), public.lowprice_find_stores(text,integer) to anon,authenticated;
