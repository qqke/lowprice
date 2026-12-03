create or replace function public.lowprice_areas()
returns jsonb language sql stable security invoker set search_path='' as $$
  select coalesce(jsonb_agg(area order by area),'[]'::jsonb)
  from (select distinct area from public.lowprice_stores where area <> '线上') a;
$$;
create or replace function public.lowprice_find_stores(p_term text, p_id integer)
returns table(store_id integer,store_name text,area text)
language sql stable security invoker set search_path='' as $$
  select s.store_id,s.store_name,s.area from public.lowprice_stores s
  where s.area <> '线上' and case when p_id is not null then s.store_id=p_id
    else strpos(lower(normalize(s.store_name || ' ' || s.area,NFKC)),lower(normalize(left(trim(p_term),80),NFKC)))>0 end
  order by s.area,s.store_name,s.store_id limit 20;
$$;
revoke all on function public.lowprice_areas(), public.lowprice_find_stores(text,integer) from public,anon,authenticated;
grant execute on function public.lowprice_areas(), public.lowprice_find_stores(text,integer) to anon,authenticated;

create or replace function public.lowprice_search(p_term text, p_area text, p_category text, p_saved text[])
returns table (jan text, name text, category text, size text, lowest_yen integer, store_count integer)
language sql stable security invoker set search_path = '' as $$
  with matches as (
    select p.jan, p.name, p.category, p.size, p.created_at
    from public.lowprice_products p
    where (p_category = '' or p.category = p_category)
      and (p_saved is null or p.jan = any(p_saved))
      and (p_term = '' or case
        when p_term ~ '^[0-9]{8}$|^[0-9]{13}$' then p.jan = p_term
        else strpos(lower(p.name), lower(p_term)) > 0 or strpos(p.jan, p_term) > 0 end)
    order by (p.jan = p_term) desc, p.created_at desc, p.jan
    limit 40
  )
  select p.jan, p.name, p.category, p.size, priced.lowest_yen, priced.store_count
  from matches p
  cross join lateral (
    select coalesce(min(q.yen) filter (where s.area <> '线上'), min(q.yen) filter (where s.area = '线上')) as lowest_yen,
      (count(*) filter (where s.area <> '线上'))::integer as store_count
    from public.lowprice_prices q join public.lowprice_stores s using (store_id)
    where q.jan = p.jan and (p_area = '' or s.area = p_area or s.area = '线上')
  ) priced
  order by (p.jan = p_term) desc, p.created_at desc, p.jan;
$$;

create or replace function public.lowprice_quotes(p_jan text, p_area text)
returns table (store_id integer, store_name text, area text, yen integer, observed_on date)
language sql stable security invoker set search_path = '' as $$
  select s.store_id, s.store_name, s.area, q.yen, q.observed_on
  from public.lowprice_prices q join public.lowprice_stores s using (store_id)
  where q.jan = p_jan and (p_area = '' or s.area = p_area or s.area = '线上')
  order by (s.area = '线上'), q.yen, q.observed_on desc, s.store_name, s.store_id;
$$;
