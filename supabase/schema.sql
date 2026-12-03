begin;

create function public.lowprice_valid_jan(code text)
returns boolean language sql immutable strict set search_path = '' as $$
  select case when code ~ '^([0-9]{8}|[0-9]{13})$' then (
    select sum(substr(code, i, 1)::int * case when (length(code)-i)%2=1 then 3 else 1 end) % 10 = 0
    from generate_series(1, length(code)) as digits(i)
  ) else false end;
$$;

create table public.lowprice_products (
  jan text primary key check (public.lowprice_valid_jan(jan)),
  name text not null check (length(trim(name)) between 1 and 150),
  category text not null check (category in ('health', 'beauty', 'daily', 'food')),
  size text check (length(size) <= 60),
  created_at timestamptz not null default now()
);

create table public.lowprice_stores (
  store_id integer generated always as identity primary key,
  store_name text not null check (length(trim(store_name)) between 1 and 100),
  area text not null check (length(trim(area)) between 1 and 50),
  unique (area, store_name)
);

create table public.lowprice_prices (
  jan text not null references public.lowprice_products (jan),
  store_id integer not null references public.lowprice_stores (store_id),
  yen integer not null check (yen between 1 and 1000000),
  observed_on date not null default ((now() at time zone 'Asia/Tokyo')::date),
  primary key (jan, store_id)
);

create index lowprice_prices_store_idx on public.lowprice_prices (store_id);
create index lowprice_products_recent_idx on public.lowprice_products (created_at desc, jan);

alter table public.lowprice_products enable row level security;
alter table public.lowprice_stores enable row level security;
alter table public.lowprice_prices enable row level security;

revoke all on public.lowprice_products, public.lowprice_stores, public.lowprice_prices from public, anon, authenticated;
grant select on public.lowprice_products, public.lowprice_stores, public.lowprice_prices to anon, authenticated;
grant insert on public.lowprice_products, public.lowprice_prices to authenticated;
grant update (yen, observed_on) on public.lowprice_prices to authenticated;

create policy lowprice_product_read on public.lowprice_products for select to anon, authenticated using (true);
create policy lowprice_store_read on public.lowprice_stores for select to anon, authenticated using (true);
create policy lowprice_price_read on public.lowprice_prices for select to anon, authenticated using (true);

create policy lowprice_product_insert on public.lowprice_products for insert to authenticated
  with check ((select auth.jwt() -> 'app_metadata' -> 'lowprice_admin') = 'true'::jsonb);
create policy lowprice_price_insert on public.lowprice_prices for insert to authenticated
  with check ((select auth.jwt() -> 'app_metadata' -> 'lowprice_admin') = 'true'::jsonb);
create policy lowprice_price_update on public.lowprice_prices for update to authenticated
  using ((select auth.jwt() -> 'app_metadata' -> 'lowprice_admin') = 'true'::jsonb)
  with check ((select auth.jwt() -> 'app_metadata' -> 'lowprice_admin') = 'true'::jsonb);

create function public.lowprice_search(p_term text, p_area text, p_category text, p_saved text[])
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
    select min(q.yen) as lowest_yen, count(*)::integer as store_count
    from public.lowprice_prices q join public.lowprice_stores s using (store_id)
    where q.jan = p.jan and (p_area = '' or s.area = p_area)
  ) priced
  order by (p.jan = p_term) desc, p.created_at desc, p.jan;
$$;

create function public.lowprice_quotes(p_jan text, p_area text)
returns table (store_id integer, store_name text, area text, yen integer, observed_on date)
language sql stable security invoker set search_path = '' as $$
  select s.store_id, s.store_name, s.area, q.yen, q.observed_on
  from public.lowprice_prices q join public.lowprice_stores s using (store_id)
  where q.jan = p_jan and (p_area = '' or s.area = p_area)
  order by q.yen, q.observed_on desc, s.store_name, s.store_id;
$$;

create function public.lowprice_record(p_input jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  code text := p_input ->> 'jan';
begin
  if (select auth.jwt() -> 'app_metadata' -> 'lowprice_admin') is distinct from 'true'::jsonb then
    raise insufficient_privilege using message = 'Lowprice administrator required';
  end if;

  if not exists (select 1 from public.lowprice_products p where p.jan = code) then
    insert into public.lowprice_products (jan, name, category, size)
    values (code, trim(p_input ->> 'name'), p_input ->> 'category', nullif(trim(p_input ->> 'size'), ''))
    on conflict (jan) do nothing;
  end if;

  insert into public.lowprice_prices (jan, store_id, yen)
  values (code, (p_input ->> 'store_id')::integer, (p_input ->> 'yen')::integer)
  on conflict (jan, store_id) do update
  set yen = excluded.yen, observed_on = excluded.observed_on;
  return true;
end;
$$;

revoke all on function public.lowprice_search(text, text, text, text[]),
  public.lowprice_quotes(text, text), public.lowprice_record(jsonb),
  public.lowprice_valid_jan(text) from public, anon, authenticated;
grant execute on function public.lowprice_search(text, text, text, text[]),
  public.lowprice_quotes(text, text) to anon, authenticated;
grant execute on function public.lowprice_record(jsonb), public.lowprice_valid_jan(text) to authenticated;

commit;
