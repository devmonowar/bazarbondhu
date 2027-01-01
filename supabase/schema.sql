-- BazarBondhu full system schema
-- Supabase Dashboard → SQL Editor-এ পুরোটা paste করে Run করুন।

create extension if not exists pgcrypto;

-- ---------- Tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  phone text,
  address text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  name_en text,
  image_url text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id bigint generated always as identity primary key,
  name text not null,
  category_id bigint references public.categories(id) on delete set null,
  price numeric(12,2) check (price is null or price >= 0),
  unit text not null default 'কেজি',
  image_url text,
  description text,
  in_stock boolean not null default true,
  featured boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique default ('BB-' || upper(substr(md5(random()::text),1,8))),
  user_id uuid references auth.users(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_address text not null,
  note text,
  subtotal numeric(12,2) not null default 0 check (subtotal >= 0),
  delivery_charge numeric(12,2) not null default 0 check (delivery_charge >= 0),
  total numeric(12,2) not null default 0 check (total >= 0),
  payment_method text not null default 'cod' check (payment_method in ('bkash','nagad','cod')),
  payment_status text not null default 'unpaid' check (payment_status in ('unpaid','pending_verification','paid','failed','refunded')),
  status text not null default 'pending' check (status in ('pending','confirmed','in_progress','delivered','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id bigint references public.products(id) on delete set null,
  product_name text not null,
  unit text,
  unit_price numeric(12,2),
  quantity int not null check (quantity > 0),
  line_total numeric(12,2)
);

create table if not exists public.payments (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  method text not null check (method in ('bkash','nagad','cod')),
  sender_number text,
  trx_id text,
  amount numeric(12,2),
  status text not null default 'submitted' check (status in ('submitted','verified','rejected')),
  verified_by uuid references auth.users(id),
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists payments_trx_unique
  on public.payments (method, trx_id) where trx_id is not null and trx_id <> '';

create table if not exists public.settings (
  key text primary key,
  value text,
  updated_at timestamptz not null default now()
);

-- আগের তৈরি database-এও constraint যোগ (আবার চালালেও সমস্যা নেই)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_price_nonneg') then
    alter table public.products add constraint products_price_nonneg check (price is null or price >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'orders_totals_nonneg') then
    alter table public.orders add constraint orders_totals_nonneg
      check (subtotal >= 0 and delivery_charge >= 0 and total >= 0);
  end if;
end $$;

-- ---------- Helper: admin কিনা ----------
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- নতুন signup হলে profile তৈরি ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, phone)
  values (new.id, new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Order তৈরি: দাম database থেকে হিসাব (browser থেকে দাম বদলানো যাবে না) ----------
create or replace function public.create_order(
  p_name text, p_phone text, p_address text, p_note text,
  p_payment_method text, p_items jsonb
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders;
  v_item jsonb;
  v_product public.products;
  v_subtotal numeric := 0;
  v_delivery numeric := 0;
  v_delivery_raw text;
  v_qty int;
begin
  if coalesce(trim(p_name), '') = '' or coalesce(trim(p_phone), '') = ''
     or coalesce(trim(p_address), '') = '' then
    raise exception 'নাম, মোবাইল নম্বর ও ঠিকানা — তিনটাই দিতে হবে।';
  end if;
  if p_payment_method not in ('bkash','nagad','cod') then
    raise exception 'পেমেন্টের মাধ্যম ঠিক নয়।';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
    raise exception 'কার্ট খালি। আগে পণ্য যোগ করুন।';
  end if;

  -- delivery_charge নিরাপদে পড়া: সংখ্যা না হলে 0, ঋণাত্মক হলে 0
  select value into v_delivery_raw from public.settings where key = 'delivery_charge';
  if v_delivery_raw is not null and trim(v_delivery_raw) ~ '^[0-9]+(\.[0-9]{1,2})?$' then
    v_delivery := greatest(0, trim(v_delivery_raw)::numeric);
  else
    v_delivery := 0;
  end if;

  insert into public.orders (user_id, customer_name, customer_phone, customer_address, note,
                             payment_method, delivery_charge)
  values (auth.uid(), trim(p_name), trim(p_phone), trim(p_address), p_note, p_payment_method, v_delivery)
  returning * into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if coalesce(v_item->>'quantity', '') !~ '^[0-9]+$' then
      raise exception 'পণ্যের পরিমাণ ঠিক নয়।';
    end if;
    v_qty := (v_item->>'quantity')::int;
    if v_qty < 1 or v_qty > 100 then
      raise exception 'একটি পণ্য সর্বোচ্চ ১০০টি অর্ডার করা যাবে।';
    end if;
    if coalesce(v_item->>'product_id', '') !~ '^[0-9]+$' then
      raise exception 'পণ্য পাওয়া যায়নি।';
    end if;
    select * into v_product from public.products where id = (v_item->>'product_id')::bigint;
    if not found then raise exception 'পণ্য পাওয়া যায়নি।'; end if;
    if not v_product.in_stock then
      raise exception '"%" পণ্যটি এখন stock-এ নেই।', v_product.name;
    end if;
    if p_payment_method in ('bkash','nagad') and v_product.price is null then
      raise exception '"%" পণ্যের দাম বসানো নেই, তাই বিকাশ/নগদে অর্ডার করা যাবে না। ক্যাশ অন ডেলিভারি বা WhatsApp-এ অর্ডার করুন।', v_product.name;
    end if;
    insert into public.order_items (order_id, product_id, product_name, unit, unit_price, quantity, line_total)
    values (v_order.id, v_product.id, v_product.name, v_product.unit, v_product.price, v_qty,
            case when v_product.price is null then null else v_product.price * v_qty end);
    v_subtotal := v_subtotal + coalesce(v_product.price, 0) * v_qty;
  end loop;

  update public.orders
     set subtotal = v_subtotal, total = v_subtotal + v_delivery, updated_at = now()
   where id = v_order.id
  returning * into v_order;

  return jsonb_build_object('id', v_order.id, 'order_no', v_order.order_no,
                            'subtotal', v_order.subtotal, 'delivery_charge', v_order.delivery_charge,
                            'total', v_order.total, 'status', v_order.status,
                            'payment_status', v_order.payment_status);
end;
$$;

-- ---------- Payment TrxID submit ----------
create or replace function public.submit_payment(
  p_order_id uuid, p_method text, p_sender_number text, p_trx_id text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order public.orders;
  v_trx text := upper(regexp_replace(coalesce(p_trx_id, ''), '\s+', '', 'g'));
  v_sender text := trim(coalesce(p_sender_number, ''));
begin
  select * into v_order from public.orders where id = p_order_id;
  if not found then raise exception 'অর্ডার পাওয়া যায়নি।'; end if;
  -- login করা customer-এর অর্ডারে শুধু তিনিই TrxID দিতে পারবেন (guest অর্ডারে সবার জন্য খোলা)
  if v_order.user_id is not null and auth.uid() is distinct from v_order.user_id then
    raise exception 'এই অর্ডারে TrxID দেওয়ার অনুমতি আপনার নেই।';
  end if;
  if v_order.payment_status not in ('unpaid','failed') then
    raise exception 'এই অর্ডারের পেমেন্ট ইতিমধ্যে জমা/যাচাই হয়ে গেছে।';
  end if;
  if p_method is distinct from v_order.payment_method or p_method = 'cod' then
    raise exception 'পেমেন্টের মাধ্যম অর্ডারের সঙ্গে মিলছে না।';
  end if;
  if v_sender = '' then
    raise exception 'যে নম্বর থেকে টাকা পাঠিয়েছেন সেটা দিন।';
  end if;
  if v_trx = '' then
    raise exception 'Transaction ID (TrxID) দিন।';
  end if;
  insert into public.payments (order_id, method, sender_number, trx_id, amount)
  values (p_order_id, p_method, v_sender, v_trx, v_order.total);
  update public.orders set payment_status = 'pending_verification', updated_at = now()
   where id = p_order_id;
  return jsonb_build_object('ok', true, 'order_no', v_order.order_no);
end;
$$;

-- ---------- Payment review (admin): payments + orders একসঙ্গে বদলায় ----------
create or replace function public.review_payment(
  p_payment_id bigint, p_decision text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_payment public.payments;
begin
  if not public.is_admin() then
    raise exception 'শুধু admin পেমেন্ট যাচাই করতে পারবেন।';
  end if;
  if p_decision not in ('verified','rejected') then
    raise exception 'সিদ্ধান্ত ঠিক নয়।';
  end if;
  select * into v_payment from public.payments where id = p_payment_id for update;
  if not found then raise exception 'পেমেন্ট পাওয়া যায়নি।'; end if;
  if v_payment.status <> 'submitted' then
    raise exception 'এই পেমেন্ট আগেই যাচাই/বাতিল হয়ে গেছে।';
  end if;

  update public.payments
     set status = p_decision, verified_by = auth.uid(), verified_at = now()
   where id = p_payment_id;

  if p_decision = 'verified' then
    update public.orders set payment_status = 'paid', updated_at = now()
     where id = v_payment.order_id;
  else
    -- অন্য verified payment থাকলে অর্ডার paid-ই থাকবে
    update public.orders set payment_status = 'failed', updated_at = now()
     where id = v_payment.order_id
       and not exists (select 1 from public.payments
                        where order_id = v_payment.order_id and status = 'verified');
  end if;

  return jsonb_build_object('ok', true, 'payment_id', p_payment_id, 'decision', p_decision);
end;
$$;

-- ---------- Row Level Security ----------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.settings enable row level security;

-- profiles: নিজেরটা নিজে, admin সব
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update
  using (id = auth.uid() or public.is_admin())
  with check ((id = auth.uid() and role = 'customer') or public.is_admin());

-- categories/products/settings: সবাই দেখতে পারবে, বদল শুধু admin
drop policy if exists categories_read on public.categories;
create policy categories_read on public.categories for select using (true);
drop policy if exists categories_admin on public.categories;
create policy categories_admin on public.categories for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists products_read on public.products;
create policy products_read on public.products for select using (true);
drop policy if exists products_admin on public.products;
create policy products_admin on public.products for all
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists settings_read on public.settings;
create policy settings_read on public.settings for select using (true);
drop policy if exists settings_admin on public.settings;
create policy settings_admin on public.settings for all
  using (public.is_admin()) with check (public.is_admin());

-- orders: customer নিজের, admin সব। তৈরি শুধু create_order() দিয়ে।
drop policy if exists orders_select on public.orders;
create policy orders_select on public.orders for select
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists orders_admin_update on public.orders;
create policy orders_admin_update on public.orders for update
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists orders_admin_delete on public.orders;
create policy orders_admin_delete on public.orders for delete
  using (public.is_admin());

drop policy if exists order_items_select on public.order_items;
create policy order_items_select on public.order_items for select
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = auth.uid() or public.is_admin())));

drop policy if exists payments_select on public.payments;
create policy payments_select on public.payments for select
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.user_id = auth.uid() or public.is_admin())));
drop policy if exists payments_admin_update on public.payments;
create policy payments_admin_update on public.payments for update
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Storage: পণ্যের ছবি ----------
insert into storage.buckets (id, name, public) values ('product-images','product-images',true)
on conflict (id) do nothing;
drop policy if exists product_images_read on storage.objects;
create policy product_images_read on storage.objects for select
  using (bucket_id = 'product-images');
drop policy if exists product_images_admin on storage.objects;
create policy product_images_admin on storage.objects for all
  using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());

-- ---------- Seed: settings ----------
insert into public.settings (key, value) values
  ('shop_name','BazarBondhu'),
  ('whatsapp_number','8801963252787'),
  ('bkash_number',''),
  ('nagad_number',''),
  ('delivery_charge','0')
on conflict (key) do nothing;

-- ---------- Seed: categories ----------
insert into public.categories (name, name_en, image_url, sort_order) values
  ('মুদি','Grocery Essentials','images/grocery.jpg',1),
  ('তাজা পণ্য','Fresh Products','images/fresh.jpg',2),
  ('দুগ্ধ ও বেকারি','Dairy & Bakery','images/dairy.jpg',3),
  ('শুকনো খাবার ও পানীয়','Snacks & Drinks','images/snacks.jpg',4),
  ('ঘরোয়া পণ্য','Home Essentials','images/household.jpg',5),
  ('ব্যক্তিগত যত্ন ও শিশু পণ্য','Personal & Baby Care','images/personal-care.jpg',6)
on conflict (name) do nothing;

-- ---------- Seed: products (দাম এখনো বসানো হয়নি — admin থেকে বসাবেন) ----------
insert into public.products (name, category_id, price, unit, image_url, description, featured, sort_order)
select v.name, c.id, null, v.unit, v.image_url, v.description, v.featured, v.sort_order
from (values
  ('চাল','মুদি','কেজি','images/product-rice.jpg','প্রতিদিনের খাবারের জন্য চাল।',true,1),
  ('ডাল','মুদি','কেজি','images/product-dal.jpg','নিত্যপ্রয়োজনীয় ডাল।',false,2),
  ('তেল','মুদি','লিটার','images/product-oil.jpg','রান্নার তেল।',false,3),
  ('তাজা শাকসবজি','তাজা পণ্য','কেজি','images/product-vegetables.jpg','মৌসুমি শাকসবজি।',true,4),
  ('ফল','তাজা পণ্য','কেজি','images/product-fruit.jpg','তাজা ফল।',false,5),
  ('ডিম','তাজা পণ্য','হালি','images/product-eggs.jpg','ডিম।',false,6),
  ('দুধ','দুগ্ধ ও বেকারি','লিটার','images/product-milk.jpg','তাজা দুধ।',true,7),
  ('দই','দুগ্ধ ও বেকারি','কাপ','images/product-doi.jpg','মিষ্টি দই।',false,8),
  ('পাউরুটি','দুগ্ধ ও বেকারি','প্যাকেট','images/product-bread.jpg','নরম পাউরুটি।',false,9),
  ('বিস্কুট','শুকনো খাবার ও পানীয়','প্যাকেট','images/product-biscuits.jpg','চায়ের সঙ্গে বিস্কুট।',false,10),
  ('নুডলস','শুকনো খাবার ও পানীয়','প্যাকেট','images/product-noodles.jpg','ইনস্ট্যান্ট নুডলস।',true,11),
  ('চা','শুকনো খাবার ও পানীয়','প্যাকেট','images/product-tea.jpg','চা পাতা।',false,12),
  ('সাবান','ঘরোয়া পণ্য','টি','images/product-soap.jpg','গোসলের সাবান।',false,13),
  ('ডিটারজেন্ট','ঘরোয়া পণ্য','প্যাকেট','images/product-detergent.jpg','কাপড় ধোয়ার ডিটারজেন্ট।',false,14),
  ('টিস্যু','ঘরোয়া পণ্য','বক্স','images/product-tissue.jpg','টিস্যু পেপার।',false,15),
  ('শ্যাম্পু','ব্যক্তিগত যত্ন ও শিশু পণ্য','বোতল','images/product-shampoo.jpg','শ্যাম্পু।',true,16),
  ('টুথপেস্ট','ব্যক্তিগত যত্ন ও শিশু পণ্য','টি','images/product-toothpaste.jpg','টুথপেস্ট।',false,17),
  ('ডায়াপার','ব্যক্তিগত যত্ন ও শিশু পণ্য','প্যাকেট','images/product-diaper.jpg','শিশুদের ডায়াপার।',false,18)
) as v(name, category_name, unit, image_url, description, featured, sort_order)
join public.categories c on c.name = v.category_name
where not exists (select 1 from public.products p where p.name = v.name);

-- ---------- Admin বানানো (account খোলার পর একবার চালাতে হবে) ----------
-- profile না থাকলেও তৈরি হয়ে admin হবে:
-- insert into public.profiles (id, role)
-- select id, 'admin' from auth.users where email = 'kenabecha.digital@gmail.com'
-- on conflict (id) do update set role = 'admin';
