-- ============================================================================
-- AKZ PERFUMES & ATTARS — COMPLETE SUPABASE (POSTGRESQL) SCHEMA & SEED SQL
-- Run this entire script inside your Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. AUTOMATIC UPDATED_AT TRIGGER FUNCTION
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 2. CATEGORIES
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id text primary key,
  name text not null unique,
  tagline text not null default '',
  image text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_categories_updated_at on public.categories;
create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. PRODUCTS & DYNAMIC ML VARIANTS (+ PRIVATE UNIT ECONOMICS COSTS)
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id text primary key,
  name text not null,
  category text not null,
  short_notes text not null default '',
  notes jsonb not null default '{"top":[],"heart":[],"base":[]}'::jsonb,
  badge text not null default '',
  badge_variant text not null default 'gold'
    check (badge_variant in ('gold', 'forest', 'sage', 'amber')),
  image text not null default '',
  image_alt text not null default '',
  rating numeric(3, 2) not null default 5.00,
  review_count integer not null default 0,
  longevity text not null default '',
  longevity_score integer not null default 90
    check (longevity_score >= 0 and longevity_score <= 100),
  concentration text not null default '',
  description text not null default '',
  default_size text not null default '50ml',
  in_stock boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_category on public.products (category);
create index if not exists idx_products_in_stock on public.products (in_stock);

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  ml text not null,
  price integer not null check (price > 0),
  in_stock boolean not null default true,
  sort_order integer not null default 0,
  unique (product_id, ml)
);

create index if not exists idx_product_variants_product_id
  on public.product_variants (product_id);

-- Private cost price table (never exposed to public storefront SELECT)
create table if not exists public.product_variant_costs (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products(id) on delete cascade,
  ml text not null,
  cost_price integer not null default 0 check (cost_price >= 0),
  unique (product_id, ml)
);

create index if not exists idx_product_variant_costs_product_id
  on public.product_variant_costs (product_id);

-- ----------------------------------------------------------------------------
-- 4. STORE SETTINGS (SINGLETON ROW id = 'default')
-- ----------------------------------------------------------------------------
create table if not exists public.store_settings (
  id text primary key default 'default',
  store_name text not null default 'AKZ PERFUMES',
  brand_tagline text not null default 'Elegance in Every Drop',
  brand_logo_url text not null default '/assets/aistudio/AKZ_Perfumes__Golden_Elegance_in_Every_Drop_328c9217.webp',
  whatsapp_number text not null default '923001234567',
  default_whatsapp_message text not null default '',
  same_as_whatsapp boolean not null default true,
  call_number text not null default '923001234567',
  email text not null default 'orders@akzperfumes.pk',
  address text not null default 'Main Bazaar, Mingora, Swat, KPK',
  business_hours text not null default 'Mon – Sat: 10:00 AM – 9:00 PM',
  announcement_text text not null default '',
  swat_delivery_fee integer not null default 0,
  nationwide_shipping_fee integer not null default 250,
  free_shipping_threshold integer not null default 0,
  default_product_cost_percent integer not null default 55,
  auto_courier_deduction_nationwide integer not null default 250,
  instagram_url text not null default '',
  facebook_url text not null default '',
  tiktok_url text not null default '',
  google_maps_url text not null default '',
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_store_settings_updated_at on public.store_settings;
create trigger trg_store_settings_updated_at
  before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. WEBSITE CONTENT, IMAGES & OUR STORY (SINGLETON ROW id = 'default')
-- ----------------------------------------------------------------------------
create table if not exists public.website_content (
  id text primary key default 'default',
  hero_banner_url text not null default '',
  hero_slides jsonb not null default '[]'::jsonb,
  shop_banner_url text not null default '',
  promo_gift_banner_url text not null default '',
  category_oud_url text not null default '',
  category_fresh_url text not null default '',
  category_attars_url text not null default '',
  category_gift_sets_url text not null default '',
  about_story_url text not null default '',
  about_craft_url text not null default '',
  contact_boutique_url text not null default '',
  gallery_photos jsonb not null default '[]'::jsonb,
  patrons_eyebrow text not null default 'Patrons Across Swat & Pakistan',
  patrons_heading text not null default 'Words from Our Patrons',
  patrons_bg_image_url text not null default '',
  patrons_bg_overlay_mode text not null default 'light-veil'
    check (patrons_bg_overlay_mode in ('light-veil', 'dark-obsidian')),
  patrons_bg_opacity integer not null default 85,
  our_story jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_website_content_updated_at on public.website_content;
create trigger trg_website_content_updated_at
  before update on public.website_content
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. PATRONS / BRAND REVIEWS
-- ----------------------------------------------------------------------------
create table if not exists public.brand_reviews (
  id text primary key,
  customer_name text not null,
  location text not null default 'Pakistan',
  rating integer not null default 5 check (rating >= 1 and rating <= 5),
  perfume_purchased text not null default '',
  quote text not null,
  avatar_url text not null default '',
  verified_buyer boolean not null default false,
  visible boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_brand_reviews_visible_created
  on public.brand_reviews (visible, created_at desc);

-- ----------------------------------------------------------------------------
-- 7. CUSTOMERS DIRECTORY (PRIVATE — ADMIN / SERVER ONLY)
-- ----------------------------------------------------------------------------
create table if not exists public.customers (
  id text primary key,
  full_name text not null,
  phone text not null,
  phone_digits text not null unique,
  email text not null unique,
  city text not null default '',
  address text not null default '',
  password_hash text,
  password_salt text,
  total_orders integer not null default 0,
  total_spent integer not null default 0,
  registered_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_customers_email on public.customers (lower(email));
create index if not exists idx_customers_phone_digits on public.customers (phone_digits);

drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. ORDERS & ORDER ITEMS (+ AUTO PROFIT SEPARATION)
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  order_id text primary key,
  customer_id text references public.customers(id) on delete set null,
  customer_name text not null,
  phone text not null,
  customer_email text,
  send_email_receipt boolean not null default false,
  zone jsonb not null default '{}'::jsonb,
  address text not null default '',
  subtotal integer not null default 0,
  delivery_fee integer not null default 0,
  delivery_expense integer not null default 0,
  total integer not null default 0,
  gross_revenue integer not null default 0,
  auto_cost integer not null default 0,
  net_profit integer not null default 0,
  method text not null default 'COD' check (method in ('COD', 'WhatsApp')),
  status text not null default 'Pending'
    check (status in ('Pending', 'Confirmed', 'Out for Delivery', 'Delivered', 'Cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_created_at on public.orders (created_at desc);
create index if not exists idx_orders_customer_id on public.orders (customer_id);
create index if not exists idx_orders_status on public.orders (status);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(order_id) on delete cascade,
  product_id text references public.products(id) on delete set null,
  name text not null,
  image text not null default '',
  category text not null default '',
  size text not null,
  unit_price integer not null default 0,
  quantity integer not null default 1 check (quantity > 0),
  selling_price integer,
  cost_price integer,
  item_profit integer
);

create index if not exists idx_order_items_order_id on public.order_items (order_id);

-- ----------------------------------------------------------------------------
-- 9. SECURITY LOGS & ADMIN SETTINGS (PRIVATE — SERVER ONLY)
-- ----------------------------------------------------------------------------
create table if not exists public.security_logs (
  id text primary key,
  timestamp_iso timestamptz not null default now(),
  timestamp_pkt text not null,
  attempted_email text not null,
  reason text not null,
  device_info text not null default '',
  ip_address text not null default '',
  email_alert_sent boolean not null default false,
  email_provider text not null default 'none'
);

create index if not exists idx_security_logs_timestamp
  on public.security_logs (timestamp_iso desc);

create table if not exists public.admin_settings (
  email text primary key,
  password_hash text,
  salt text,
  two_factor_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_admin_settings_updated_at on public.admin_settings;
create trigger trg_admin_settings_updated_at
  before update on public.admin_settings
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. SAFE PUBLIC ORDER TRACKING RPC (RETURNS NON-SENSITIVE FIELDS ONLY)
-- ----------------------------------------------------------------------------
create or replace function public.track_order_public(p_order_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean text;
  v_order public.orders%rowtype;
  v_items jsonb;
begin
  v_clean := upper(regexp_replace(coalesce(p_order_id, ''), '^#', ''));
  if length(trim(v_clean)) = 0 then
    return null;
  end if;

  select * into v_order
  from public.orders
  where upper(regexp_replace(order_id, '^#', '')) = v_clean
  limit 1;

  if not found then
    return null;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'productId', oi.product_id,
        'name', oi.name,
        'image', oi.image,
        'category', oi.category,
        'size', oi.size,
        'unitPrice', oi.unit_price,
        'quantity', oi.quantity
      )
    ),
    '[]'::jsonb
  )
  into v_items
  from public.order_items oi
  where oi.order_id = v_order.order_id;

  return jsonb_build_object(
    'orderId', v_order.order_id,
    'createdAt', v_order.created_at,
    'customerName', v_order.customer_name,
    'zone', v_order.zone,
    'items', v_items,
    'total', v_order.total,
    'method', v_order.method,
    'status', v_order.status
  );
end;
$$;

grant execute on function public.track_order_public(text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 10B. SAFE ORDER & CUSTOMER WRITE RPCS (NO PUBLIC SELECT EXPOSURE)
-- Allows the Express backend to persist customer signups & new orders even
-- before SUPABASE_SERVICE_ROLE_KEY is added, while keeping RLS SELECT locked.
-- ----------------------------------------------------------------------------
create or replace function public.register_customer_public(p_customer jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text;
  v_email text;
  v_phone_digits text;
  v_existing_id text;
begin
  v_id := nullif(trim(coalesce(p_customer->>'id', '')), '');
  v_email := lower(trim(coalesce(p_customer->>'email', '')));
  v_phone_digits := regexp_replace(coalesce(p_customer->>'phone_digits', p_customer->>'phone', ''), '\D', '', 'g');

  if v_id is null or v_email = '' or length(trim(coalesce(p_customer->>'full_name', ''))) < 2 then
    return jsonb_build_object('ok', false, 'error', 'Invalid customer payload');
  end if;

  select c.id into v_existing_id
  from public.customers c
  where lower(c.email) = v_email
     or (length(v_phone_digits) >= 10 and c.phone_digits = v_phone_digits)
  limit 1;

  if v_existing_id is not null then
    return jsonb_build_object('ok', true, 'id', v_existing_id, 'existed', true);
  end if;

  insert into public.customers (
    id, full_name, phone, phone_digits, email, city, address,
    password_hash, password_salt, total_orders, total_spent, registered_at
  ) values (
    v_id,
    left(trim(coalesce(p_customer->>'full_name', '')), 120),
    left(trim(coalesce(p_customer->>'phone', '')), 32),
    v_phone_digits,
    left(v_email, 160),
    left(trim(coalesce(p_customer->>'city', '')), 80),
    left(trim(coalesce(p_customer->>'address', '')), 400),
    nullif(p_customer->>'password_hash', ''),
    nullif(p_customer->>'password_salt', ''),
    greatest(0, coalesce((p_customer->>'total_orders')::integer, 0)),
    greatest(0, coalesce((p_customer->>'total_spent')::integer, 0)),
    coalesce((p_customer->>'registered_at')::timestamptz, now())
  )
  on conflict (id) do update set
    full_name = excluded.full_name,
    phone = excluded.phone,
    city = excluded.city,
    address = excluded.address;

  return jsonb_build_object('ok', true, 'id', v_id, 'existed', false);
end;
$$;

grant execute on function public.register_customer_public(jsonb) to anon, authenticated;

create or replace function public.submit_order_public(p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order_id text;
  v_customer_id text;
  v_valid_customer_id text;
  v_method text;
  v_item jsonb;
  v_product_id text;
  v_valid_product_id text;
  v_items_count integer := 0;
begin
  v_order_id := left(trim(coalesce(p_order->>'order_id', '')), 32);
  if v_order_id = '' or jsonb_typeof(p_order->'items') <> 'array' or jsonb_array_length(p_order->'items') = 0 then
    return jsonb_build_object('ok', false, 'error', 'Invalid order payload');
  end if;

  v_customer_id := nullif(trim(coalesce(p_order->>'customer_id', '')), '');
  if v_customer_id is not null then
    select c.id into v_valid_customer_id
    from public.customers c
    where c.id = v_customer_id
    limit 1;
  end if;

  v_method := case when p_order->>'method' = 'WhatsApp' then 'WhatsApp' else 'COD' end;

  if exists (select 1 from public.orders o where o.order_id = v_order_id) then
    return jsonb_build_object('ok', true, 'order_id', v_order_id, 'existed', true);
  end if;

  insert into public.orders (
    order_id, customer_id, customer_name, phone, customer_email,
    send_email_receipt, zone, address, subtotal, delivery_fee,
    delivery_expense, total, gross_revenue, auto_cost, net_profit,
    method, status, created_at
  ) values (
    v_order_id,
    v_valid_customer_id,
    left(coalesce(nullif(trim(p_order->>'customer_name'), ''), 'Customer'), 120),
    left(trim(coalesce(p_order->>'phone', '')), 40),
    nullif(left(trim(coalesce(p_order->>'customer_email', '')), 160), ''),
    coalesce((p_order->>'send_email_receipt')::boolean, false),
    coalesce(p_order->'zone', '{}'::jsonb),
    left(trim(coalesce(p_order->>'address', '')), 400),
    greatest(0, coalesce((p_order->>'subtotal')::integer, 0)),
    greatest(0, coalesce((p_order->>'delivery_fee')::integer, 0)),
    greatest(0, coalesce((p_order->>'delivery_expense')::integer, 0)),
    greatest(0, coalesce((p_order->>'total')::integer, 0)),
    greatest(0, coalesce((p_order->>'gross_revenue')::integer, 0)),
    greatest(0, coalesce((p_order->>'auto_cost')::integer, 0)),
    coalesce((p_order->>'net_profit')::integer, 0),
    v_method,
    'Pending',
    coalesce((p_order->>'created_at')::timestamptz, now())
  );

  for v_item in select * from jsonb_array_elements(p_order->'items')
  loop
    v_product_id := nullif(trim(coalesce(v_item->>'product_id', '')), '');
    v_valid_product_id := null;
    if v_product_id is not null then
      select p.id into v_valid_product_id from public.products p where p.id = v_product_id limit 1;
    end if;

    insert into public.order_items (
      order_id, product_id, name, image, category, size,
      unit_price, quantity, selling_price, cost_price, item_profit
    ) values (
      v_order_id,
      v_valid_product_id,
      left(coalesce(nullif(trim(v_item->>'name'), ''), 'Perfume'), 160),
      coalesce(v_item->>'image', ''),
      left(coalesce(v_item->>'category', ''), 80),
      left(coalesce(nullif(trim(v_item->>'size'), ''), '50ml'), 40),
      greatest(0, coalesce((v_item->>'unit_price')::integer, 0)),
      greatest(1, coalesce((v_item->>'quantity')::integer, 1)),
      case when v_item ? 'selling_price' and v_item->>'selling_price' is not null then (v_item->>'selling_price')::integer else null end,
      case when v_item ? 'cost_price' and v_item->>'cost_price' is not null then (v_item->>'cost_price')::integer else null end,
      case when v_item ? 'item_profit' and v_item->>'item_profit' is not null then (v_item->>'item_profit')::integer else null end
    );
    v_items_count := v_items_count + 1;
  end loop;

  if v_valid_customer_id is not null then
    update public.customers c
    set
      total_orders = coalesce((
        select count(*)::integer from public.orders o
        where o.customer_id = v_valid_customer_id and o.status <> 'Cancelled'
      ), 0),
      total_spent = coalesce((
        select coalesce(sum(o.total), 0)::integer from public.orders o
        where o.customer_id = v_valid_customer_id and o.status <> 'Cancelled'
      ), 0)
    where c.id = v_valid_customer_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'order_id', v_order_id,
    'customer_id', v_valid_customer_id,
    'items_count', v_items_count
  );
end;
$$;

grant execute on function public.submit_order_public(jsonb) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 11. ROW LEVEL SECURITY (RLS) POLICIES
-- ----------------------------------------------------------------------------
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_variant_costs enable row level security;
alter table public.store_settings enable row level security;
alter table public.website_content enable row level security;
alter table public.brand_reviews enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.security_logs enable row level security;
alter table public.admin_settings enable row level security;

-- Public read-only catalog policies (safe storefront fields only)
drop policy if exists "Public can read categories" on public.categories;
create policy "Public can read categories"
  on public.categories for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read products" on public.products;
create policy "Public can read products"
  on public.products for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read product variants" on public.product_variants;
create policy "Public can read product variants"
  on public.product_variants for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read store settings" on public.store_settings;
create policy "Public can read store settings"
  on public.store_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read website content" on public.website_content;
create policy "Public can read website content"
  on public.website_content for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read visible reviews" on public.brand_reviews;
create policy "Public can read visible reviews"
  on public.brand_reviews for select
  to anon, authenticated
  using (visible = true);

-- Note: product_variant_costs, customers, orders, order_items, security_logs,
-- and admin_settings intentionally have NO public anon policies.
-- Server routes using SUPABASE_SERVICE_ROLE_KEY bypass RLS securely.

-- ----------------------------------------------------------------------------
-- 12. INITIAL SEED DATA (IDEMPOTENT)
-- ----------------------------------------------------------------------------
insert into public.categories (id, name, tagline, image, sort_order) values
  ('cat-oud', 'Oriental & Oud', 'Deep, Resinous & Royal', 'https://lh3.googleusercontent.com/aida-public/AB6AXuCtDbJzs1scDSdlafsbIBtylfRBM1ubVHsg-Rl4nlrWUMubnuFx4E0cp3R_wwO1QOlbTj1urntcUKcc7BmYr9wsGTypYhM2f0gvQ0VcpduBYTgFqg24qCnJ98o838v3yaUoVHR4b4yDPBgytqVJcN8FFiCnol2D4RjaAUdvO7xrrxiQaWDQk1ru-R9UW5C73DIof_CdisbQ6oq3wixpa7OKiF2nXwbjfH_spgEwgiY', 1),
  ('cat-fresh', 'Fresh & Woody', 'Crisp, Alpine & Invigorating', 'https://lh3.googleusercontent.com/aida-public/AB6AXuC9J7c2DozkrpdVIw3sLVEqR983M-457xPxFTrwKkkp236ewaUhDEHyyt-6xt9TVnT1LpEvghb3Vlo7pCJ1IY3p-nTJ8kdmokbZ8tUyUfwm9pl9v-eCSwbF8VXw3wYGhZyoG6eyPVJ2hZWVXuANvZYZKWysgFNdUBJlJm54iXcL_70UZmmA_RayTIeF8iAYAznf6SlzmWkDXqxiOgjt0m5b5CO_UFb48_xnS7-xlmk', 2),
  ('cat-attars', 'Attars', 'Pure & Concentrated Oils', 'https://lh3.googleusercontent.com/aida-public/AB6AXuATeWxDNXaR1heL-aE8qV5I0S0nJhT9aO6ggj__p2NfTX4G5bZY-TPz4JwDuxNgdyPArbNyNkRNV6OFT_8lTBWT0r87B5LDwut02j7LVcLP_7_Z8iB0fUvK6DSISDKwkdkcmWYDAD8bLC3_ZllDcMbJbe-lCzi9EAZkfYUKV4HIE3RNtRoVxq0r8Qp5NzQu231Ji5P_0IzKl0Nai1nUMh9KjyZFpg7Csexy15KrjM8', 3),
  ('cat-gift-sets', 'Gift Sets', 'Wedding & Eid Coffrets', '/assets/images/category_gift_sets_1796199042700.jpg', 4)
on conflict (id) do nothing;

insert into public.store_settings (
  id, store_name, brand_tagline, brand_logo_url, whatsapp_number,
  default_whatsapp_message, same_as_whatsapp, call_number, email, address,
  business_hours, announcement_text, swat_delivery_fee, nationwide_shipping_fee,
  free_shipping_threshold, default_product_cost_percent, auto_courier_deduction_nationwide,
  instagram_url, facebook_url, tiktok_url, google_maps_url
) values (
  'default',
  'AKZ PERFUMES',
  'Elegance in Every Drop',
  '/assets/aistudio/AKZ_Perfumes__Golden_Elegance_in_Every_Drop_328c9217.webp',
  '923001234567',
  E'Assalam-o-Alaikum Syed Hamza!\nThis fragrance is a reminder that you are always in my thoughts and prayers. May it bring you joy, confidence, and blessings wherever you go. Wear it and remember how much you are loved.\nWarmest regards.',
  true,
  '923001234567',
  'orders@akzperfumes.pk',
  'Main Bazaar, Mingora, Swat, KPK',
  'Mon – Sat: 10:00 AM – 9:00 PM',
  'Free Cash on Delivery across Swat Valley (Mingora, Saidu Sharif, Bahrain & Kalam) | Nationwide Shipping Available',
  0,
  250,
  0,
  55,
  250,
  'https://instagram.com/akzperfumes',
  'https://facebook.com/akzperfumes',
  '',
  'https://maps.google.com/?q=Mingora,Swat,KPK'
)
on conflict (id) do nothing;

insert into public.website_content (
  id, hero_banner_url, hero_slides, shop_banner_url, promo_gift_banner_url,
  category_oud_url, category_fresh_url, category_attars_url, category_gift_sets_url,
  about_story_url, about_craft_url, contact_boutique_url, gallery_photos,
  patrons_eyebrow, patrons_heading, patrons_bg_image_url, patrons_bg_overlay_mode,
  patrons_bg_opacity, our_story
) values (
  'default',
  '/assets/aistudio/AKZ_Perfumes__Golden_Elegance_in_Every_Drop_328c9217.webp',
  '[
    {"id":"hero-slide-1","imageUrl":"/assets/aistudio/AKZ_Perfumes__Golden_Elegance_in_Every_Drop_328c9217.webp","headline":"Official Swat Atelier Emblem","subtext":"Crafted in Swat • 100% Pure Cold-Macerated Oils","active":true},
    {"id":"hero-slide-2","imageUrl":"/assets/images/shop_collection_banner_1796199042773.jpg","headline":"Mountain Oud & Alpine Botanicals","subtext":"90-Day rested extraits calibrated for timeless projection.","active":false},
    {"id":"hero-slide-3","imageUrl":"/assets/images/promo_gift_sets_banner_1796199042907.jpg","headline":"Royal Eid & Wedding Coffrets","subtext":"Velvet and gold-sealed presentation sets ready for gifting.","active":false}
  ]'::jsonb,
  '/assets/images/shop_collection_banner_1796199042773.jpg',
  '/assets/images/promo_gift_sets_banner_1796199042907.jpg',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuCtDbJzs1scDSdlafsbIBtylfRBM1ubVHsg-Rl4nlrWUMubnuFx4E0cp3R_wwO1QOlbTj1urntcUKcc7BmYr9wsGTypYhM2f0gvQ0VcpduBYTgFqg24qCnJ98o838v3yaUoVHR4b4yDPBgytqVJcN8FFiCnol2D4RjaAUdvO7xrrxiQaWDQk1ru-R9UW5C73DIof_CdisbQ6oq3wixpa7OKiF2nXwbjfH_spgEwgiY',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuC9J7c2DozkrpdVIw3sLVEqR983M-457xPxFTrwKkkp236ewaUhDEHyyt-6xt9TVnT1LpEvghb3Vlo7pCJ1IY3p-nTJ8kdmokbZ8tUyUfwm9pl9v-eCSwbF8VXw3wYGhZyoG6eyPVJ2hZWVXuANvZYZKWysgFNdUBJlJm54iXcL_70UZmmA_RayTIeF8iAYAznf6SlzmWkDXqxiOgjt0m5b5CO_UFb48_xnS7-xlmk',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuATeWxDNXaR1heL-aE8qV5I0S0nJhT9aO6ggj__p2NfTX4G5bZY-TPz4JwDuxNgdyPArbNyNkRNV6OFT_8lTBWT0r87B5LDwut02j7LVcLP_7_Z8iB0fUvK6DSISDKwkdkcmWYDAD8bLC3_ZllDcMbJbe-lCzi9EAZkfYUKV4HIE3RNtRoVxq0r8Qp5NzQu231Ji5P_0IzKl0Nai1nUMh9KjyZFpg7Csexy15KrjM8',
  '/assets/images/category_gift_sets_1796199042700.jpg',
  'https://lh3.googleusercontent.com/aida-public/AB6AXuAdRU9ovTxKh4pMiFPqdK9N-B_aMPZq4R_Md9PSxOGw3qTeMw_5fm5rsE54ePnPfPUjlX873ep2jf-HFqWyN1jFUM-bYwj05bljbNvMVNltPui9XAq4P8lNsFIS9Unmi5_KOOhOHSLErj2FNAc-kTSKiA8oBNpPEgzWYZlY-sdGCp2QCiyqTTw6lhVQ8rz4PDJb6EmoZM8lzLISD9kDd9iaIh3t3L8Y4_1SmDnCt7g',
  '/assets/images/about_secondary_craft_1796199042245.jpg',
  '/assets/images/contact_swat_boutique_1796199042379.jpg',
  '[
    {"id":"gal-01","imageUrl":"/assets/images/lookbook_unboxing_showcase_1796199042749.jpg","caption":"Wax-sealed matte black coffret unboxing with cedar botanicals","visible":true,"createdAt":"2026-01-10T10:00:00.000Z"},
    {"id":"gal-02","imageUrl":"/assets/images/about_secondary_craft_1796199042245.jpg","caption":"Raw aged agarwood, Kashmiri red saffron & green cardamom pods","visible":true,"createdAt":"2026-01-12T10:00:00.000Z"},
    {"id":"gal-03","imageUrl":"/assets/images/contact_swat_boutique_1796199042379.jpg","caption":"Inside our Main Bazaar, Mingora consultation bar in Swat Valley","visible":true,"createdAt":"2026-01-14T10:00:00.000Z"},
    {"id":"gal-04","imageUrl":"/assets/images/promo_gift_sets_banner_1796199042907.jpg","caption":"Bespoke velvet three-bottle Eid & Wedding presentation coffret","visible":true,"createdAt":"2026-01-16T10:00:00.000Z"}
  ]'::jsonb,
  'Patrons Across Swat & Pakistan',
  'Words from Our Patrons',
  '',
  'light-veil',
  85,
  '{
    "eyebrow": "OUR STORY",
    "heading": "Crafted in the Heart of Swat Valley",
    "paragraph1": "AKZ Perfumes was born from an unyielding obsession with high-grade natural aromatics, aging oud wood, and wild mountain botanicals. Founded in the historic heart of Swat, our formulations are composed to endure both cold alpine currents and warm valley afternoons across Pakistan.",
    "paragraph2": "From harvesting high-altitude conifer resin to cold-resting our extraits for 90 days in darkened vessels in Mingora, every bottle honours both timeless eastern attar traditions and modern haute parfumerie.",
    "quote": "Pure botanical extraits, cold-rested in Swat Valley for timeless longevity.",
    "imageUrl": "https://lh3.googleusercontent.com/aida-public/AB6AXuAdRU9ovTxKh4pMiFPqdK9N-B_aMPZq4R_Md9PSxOGw3qTeMw_5fm5rsE54ePnPfPUjlX873ep2jf-HFqWyN1jFUM-bYwj05bljbNvMVNltPui9XAq4P8lNsFIS9Unmi5_KOOhOHSLErj2FNAc-kTSKiA8oBNpPEgzWYZlY-sdGCp2QCiyqTTw6lhVQ8rz4PDJb6EmoZM8lzLISD9kDd9iaIh3t3L8Y4_1SmDnCt7g"
  }'::jsonb
)
on conflict (id) do nothing;

insert into public.brand_reviews (
  id, customer_name, location, rating, perfume_purchased, quote, avatar_url, verified_buyer, visible, created_at
) values
  ('rev-01', 'Tariq Khan', 'Mingora, Swat', 5, 'Swat Emerald Oud', 'The longevity of Swat Emerald Oud is unreal. Sprayed it at 8 AM in Mingora and could still smell the sweet cedar and oud during dinner. Easily rivals niche French perfumery at a third of the price.', '', true, true, '2026-01-15T10:00:00.000Z'),
  ('rev-02', 'Dr. Ayesha Noor', 'Saidu Sharif', 5, 'Kalam Mist', 'Cash on delivery arrived the very next day in Saidu Sharif. The packaging with wax seal and magnetic box feels like an ultra-luxury international brand. Kalam Mist is my new signature scent.', '', true, true, '2026-01-22T14:30:00.000Z'),
  ('rev-03', 'Hamza Yousafzai', 'Madyan / Islamabad', 5, 'Royal Amber Swat', 'Being an attar collector, Royal Amber Swat blew me away. No alcohol burn, pure velvety sandalwood with saffron. Outstanding craft from our own valley.', '', true, true, '2026-02-02T16:45:00.000Z')
on conflict (id) do nothing;

insert into public.products (
  id, name, category, short_notes, notes, badge, badge_variant, image, image_alt,
  rating, review_count, longevity, longevity_score, concentration, description, default_size, in_stock
) values
  (
    'akz-01', 'Swat Emerald Oud', 'Oriental & Oud', 'Agarwood • Pine Resin • Bergamot',
    '{"top":["Calabrian Bergamot","Crushed Swat Pine Needle","Cardamom"],"heart":["Wild Himalayan Pine Resin","Damask Rose","Cedarwood"],"base":["Aged Assam Agarwood (Oud)","Oakmoss","Golden Amber"]}'::jsonb,
    'Best Seller', 'gold',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuA3iCxRG79S5rD91rvgr6YOhxeBTxTx1pMEUNHy940k1nghq2Qr2Jmlw1_1FYYO25llKi_ri8QRNP8bvyGcHeGvnPmpR03vHnbMgshLpFQ9A8KSKn_qtXjjb8ZYKNutV2QN6H1XmW9YtSx6ewSozA8yloL7CwqxteHZNOwBbqMFFWD_WgnwF0gGt2cF2zte2l2JZNAaKuN9NYswsvVa9kOO1eV6V-goBDqTfIUcia8',
    'Square luxury perfume flacon labeled Swat Emerald Oud filled with dark golden-green fragrant extrait.',
    4.9, 128, '14+ Hours', 95, '32% Extrait de Parfum',
    'Our flagship tribute to the emerald conifer ridges of Swat. Opens with crisp mountain bergamot and crushed pine needles before settling into a velvety, 90-day cold-macerated agarwood and resinous cedar trail.',
    '50ml', true
  ),
  (
    'akz-02', 'Kalam Mist', 'Fresh & Woody', 'Crisp Cedar • Juniper • White Musk',
    '{"top":["Zesty Lemon Peel","Alpine Juniper Berry","River Mint"],"heart":["Himalayan White Cedar","Dewy Violet Leaf","Neroli"],"base":["Clean White Musk","Haitian Vetiver","Driftwood"]}'::jsonb,
    'New', 'sage',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCRtOdDpO9uc8EiZLATc_St__RvQoqNYZBxH-wPaS5QHkEiJFqI7--VI8TyTJR7FaH_J3iabU95QvLbHcCjKdjWFo4t7qOqb1dO2Nt2JcnlwxzV5NoN8vyyeJxDpvA3LPhtvgZP1eFNOsMMs2SxdKFlTyu977p9vxThnC77npgdHLka5XDoaeTIPLK-0tTCQXnqQsVfzp0aySyDNLFJ0A00hqItiYa2iiTG6GuNEsM',
    'Crystal-clear glass perfume bottle titled Kalam Mist beside cool turquoise alpine river waters.',
    4.8, 94, '10–12 Hours', 84, '28% Extrait de Parfum',
    'Bottled at dawn beside the glacial waters of Kalam. Crisp citrus and wild juniper evoke cold mountain spray, balanced effortlessly by smooth white cedar and lingering river vetiver.',
    '50ml', true
  ),
  (
    'akz-03', 'Malam Jabba Noir', 'Oriental & Oud', 'Smoky Vetiver • Black Leather • Amber',
    '{"top":["Black Peppercorn","Saffron Thread","Bitter Citrus"],"heart":["Smoky Vetiver","Black Mountain Leather","Incense"],"base":["Dark Ambergris","Charred Oud","Labdanum"]}'::jsonb,
    'Oud Special', 'forest',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCkiLwIXC-GQXwPEvBc7V1VaI-HvCXc64mt8TDc03e1Vq-gAVVvei35uFNhkq3WF1jmz3hPgIL7Kzpis0oPZSti-8jfG8rvVgWCwB0sJqp2jnvqlkJecPY_1Cn0v7mntLeJ3qmqmr6SNFaH5NW-hEnW_nlXFZ6WMWVUW1f2TyUsckNTMSp8lYBgENh-xKshgAyKPhEdT0S4WLO1kQ5ek3tghNS9n6MtUDmR7ePOpoA',
    'Dark obsidian glass perfume flacon titled Malam Jabba Noir resting on charred aged wood.',
    5.0, 76, '16+ Hours', 98, '35% Extrait de Parfum',
    'Formulated for crisp winter evenings at high altitude. Deep smoky vetiver and supple black leather wrap around rich ambergris and charred agarwood for an unforgettable nocturnal presence.',
    '50ml', true
  ),
  (
    'akz-04', 'Royal Amber Swat', 'Attars', 'Warm Tonka • Saffron • Sandalwood',
    '{"top":["Kashmiri Red Saffron","Sweet Mandarin","Nutmeg"],"heart":["Mysore Sandalwood","Turkish Rose Oil","Myrrh"],"base":["Roasted Tonka Bean","Aged Resin Amber","Pure Musk"]}'::jsonb,
    'Artisanal Attar', 'amber',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuB-eB1PQFH0lduj8kF-oOGMTKQ645T0ExrK39XZkuzesHVkVFwdOGqKwklErcmL-4mfTvf4p5W2YnuJVoknMnziUcGEm04K82tig9YmunrRr54ZsDNnMRzQlpreqQ990NNEsV7a3sAeV04zkLvOESBUolXYvnzebTaT76THizysL7qHtPX9ui-LgeknuDK-HvRdKboOtPNWAjCPJoISKCcZpReVsN2NfQIUc6kaLJ0',
    'Traditional cut crystal attar flacon named Royal Amber Swat surrounded by sandalwood and saffron.',
    4.9, 112, '18+ Hours', 99, '100% Alcohol-Free Pure Oil',
    'Slowly hydro-distilled in traditional copper degs without a single drop of alcohol. Luminous saffron threads melt into creamy sandalwood and roasted tonka for intimate, all-day radiance.',
    '50ml', true
  ),
  (
    'akz-05', 'Ushu Cedar & Citrus', 'Fresh & Woody', 'Bergamot • Deodar Cedar • Vetiver',
    '{"top":["Green Bergamot","Grapefruit Zest","Pink Pepper"],"heart":["Ushu Deodar Cedar","Wild Thyme","Clary Sage"],"base":["Earthy Vetiver","Ambroxan","White Cedarwood"]}'::jsonb,
    'New', 'sage',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuC9J7c2DozkrpdVIw3sLVEqR983M-457xPxFTrwKkkp236ewaUhDEHyyt-6xt9TVnT1LpEvghb3Vlo7pCJ1IY3p-nTJ8kdmokbZ8tUyUfwm9pl9v-eCSwbF8VXw3wYGhZyoG6eyPVJ2hZWVXuANvZYZKWysgFNdUBJlJm54iXcL_70UZmmA_RayTIeF8iAYAznf6SlzmWkDXqxiOgjt0m5b5CO_UFb48_xnS7-xlmk',
    'Refreshing citrus and alpine cedar scent inspired by Ushu Valley.',
    4.7, 64, '10+ Hours', 82, '26% Extrait de Parfum',
    'Sparkling green citrus meets towering Ushu deodar cedars. Designed for effortless daytime elegance from office mornings in Mingora to sunlit drives through the valley.',
    '50ml', true
  ),
  (
    'akz-06', 'Shahi Musk & Rose Attar', 'Attars', 'Damask Rose • White Musk • Oud',
    '{"top":["Dewy Taif Rose","Sweet Violet","Saffron"],"heart":["Velvet Damask Rose","Orris Butter","Jasmine"],"base":["Royal White Musk","Soft Hindi Oud","Benzoin"]}'::jsonb,
    'Best Seller', 'gold',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuATeWxDNXaR1heL-aE8qV5I0S0nJhT9aO6ggj__p2NfTX4G5bZY-TPz4JwDuxNgdyPArbNyNkRNV6OFT_8lTBWT0r87B5LDwut02j7LVcLP_7_Z8iB0fUvK6DSISDKwkdkcmWYDAD8bLC3_ZllDcMbJbe-lCzi9EAZkfYUKV4HIE3RNtRoVxq0r8Qp5NzQu231Ji5P_0IzKl0Nai1nUMh9KjyZFpg7Csexy15KrjM8',
    'Pure concentrated rose and white musk attar crafted in copper stills.',
    4.9, 83, '16+ Hours', 94, '100% Pure Concentrated Attar',
    'Hand-picked morning rose petals co-distilled over a pure white musk and aged sandalwood base. Alcohol-free, serene, and remarkably persistent on skin and fabric.',
    '50ml', true
  ),
  (
    'akz-07', 'Fizagat Amber Reserve', 'Oriental & Oud', 'Golden Amber • Cardamom • Smoked Oud',
    '{"top":["Green Cardamom","Cinnamon Bark","Blood Orange"],"heart":["Golden Amber","Roasted Frankincense","Patchouli"],"base":["Smoked Agarwood","Madagascar Vanilla","Sandalwood"]}'::jsonb,
    'Oud Special', 'forest',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuA2bq_75wbOe6CCrqKd1yFDS8rOQK8i5mHyzwEC-sQ6mQovAkhk2fXTK392-fZow3jTcDiW7KIgWWQVYG6gyDHdThNpEnbd-YoYTMUYVONUFzYFd-H5PoNTWPV58nnLRDpLibGsMouUMOqroZfCE-BdFLfaabfAvKQCmaFR5AJJqNNAQ0_FmZGWs6v56JTmPp-kEA53LU9lxgqpUSRu-IJAOFD7_8La88q3-QeITGE',
    'Fizagat Amber Reserve luxury perfume flacon in golden mountain light.',
    4.8, 59, '14+ Hours', 92, '30% Extrait de Parfum',
    'Warm spiced cardamom and molten golden amber layered over smoky agarwood. Capped at 250 numbered flacons per harvest maceration.',
    '50ml', true
  ),
  (
    'akz-08', 'Swat Heritage Discovery Box', 'Gift Sets', 'Oud • Fresh Citrus • Royal Amber Trio',
    '{"top":["Bergamot","Pine Needle","Kashmiri Saffron"],"heart":["Cedarwood","Juniper Berry","Damask Rose"],"base":["Agarwood","White Musk","Sandalwood Amber"]}'::jsonb,
    'Best Seller', 'gold',
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCtDbJzs1scDSdlafsbIBtylfRBM1ubVHsg-Rl4nlrWUMubnuFx4E0cp3R_wwO1QOlbTj1urntcUKcc7BmYr9wsGTypYhM2f0gvQ0VcpduBYTgFqg24qCnJ98o838v3yaUoVHR4b4yDPBgytqVJcN8FFiCnol2D4RjaAUdvO7xrrxiQaWDQk1ru-R9UW5C73DIof_CdisbQ6oq3wixpa7OKiF2nXwbjfH_spgEwgiY',
    'Swat Heritage Discovery Box luxury gift presentation with forest pine backdrop.',
    5.0, 47, '12–18 Hours', 96, 'Curated Extrait & Attar Collector Set',
    'Presented in a magnetic forest-green coffret sealed with brushed gold crest. Pairs Swat Emerald Oud, Kalam Mist, and Royal Amber Swat for gifting or personal exploration.',
    '50ml', true
  )
on conflict (id) do nothing;

insert into public.product_variants (product_id, ml, price, in_stock, sort_order) values
  ('akz-01', '10ml', 1150, true, 1), ('akz-01', '30ml', 2800, true, 2), ('akz-01', '50ml', 4200, true, 3), ('akz-01', '100ml', 7400, true, 4),
  ('akz-02', '10ml', 950, true, 1),  ('akz-02', '30ml', 2450, true, 2), ('akz-02', '50ml', 3800, true, 3), ('akz-02', '100ml', 6600, true, 4),
  ('akz-03', '10ml', 1250, true, 1), ('akz-03', '30ml', 3000, true, 2), ('akz-03', '50ml', 4500, true, 3), ('akz-03', '100ml', 7900, true, 4),
  ('akz-04', '10ml', 900, true, 1),  ('akz-04', '25ml', 1950, true, 2), ('akz-04', '50ml', 3200, true, 3), ('akz-04', '100ml', 5400, true, 4),
  ('akz-05', '10ml', 850, true, 1),  ('akz-05', '30ml', 2200, true, 2), ('akz-05', '50ml', 3500, true, 3), ('akz-05', '100ml', 5800, true, 4),
  ('akz-06', '10ml', 950, true, 1),  ('akz-06', '25ml', 2100, true, 2), ('akz-06', '50ml', 3600, true, 3), ('akz-06', '100ml', 6200, true, 4),
  ('akz-07', '10ml', 1100, true, 1), ('akz-07', '30ml', 2650, true, 2), ('akz-07', '50ml', 4100, true, 3), ('akz-07', '100ml', 7100, true, 4),
  ('akz-08', '30ml', 4200, true, 1), ('akz-08', '50ml', 6500, true, 2), ('akz-08', '100ml', 10800, true, 3)
on conflict (product_id, ml) do nothing;

insert into public.product_variant_costs (product_id, ml, cost_price) values
  ('akz-01', '10ml', 550),  ('akz-01', '30ml', 1450), ('akz-01', '50ml', 2200), ('akz-01', '100ml', 3850),
  ('akz-02', '10ml', 450),  ('akz-02', '30ml', 1250), ('akz-02', '50ml', 1950), ('akz-02', '100ml', 3450),
  ('akz-03', '10ml', 600),  ('akz-03', '30ml', 1550), ('akz-03', '50ml', 2350), ('akz-03', '100ml', 4100),
  ('akz-04', '10ml', 420),  ('akz-04', '25ml', 950),  ('akz-04', '50ml', 1650), ('akz-04', '100ml', 2800),
  ('akz-05', '10ml', 400),  ('akz-05', '30ml', 1100), ('akz-05', '50ml', 1800), ('akz-05', '100ml', 3000),
  ('akz-06', '10ml', 450),  ('akz-06', '25ml', 1050), ('akz-06', '50ml', 1850), ('akz-06', '100ml', 3200),
  ('akz-07', '10ml', 520),  ('akz-07', '30ml', 1350), ('akz-07', '50ml', 2150), ('akz-07', '100ml', 3700),
  ('akz-08', '30ml', 2100), ('akz-08', '50ml', 3350), ('akz-08', '100ml', 5600)
on conflict (product_id, ml) do nothing;
