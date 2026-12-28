-- المحرّك: فواتير مرقّمة، طابعات المحلات وطابور الطباعة، وسجل التدقيق.
-- كلها بمخطط منفصل ما يوصله الموقع ولا PostgREST، بس دور المحرّك.
create schema engine;
revoke all on schema engine from public, anon, authenticated;

/* ---------- دور دخول المحرّك: مو مدير قاعدة، وما يتخطى RLS ----------
   كلمة السر تنحط يدوياً مرة وحدة وقت التشغيل:  alter role ziru_engine login password '...';
   قراءة الطلبات والمحلات تمشي بعد set local role، فنفس قواعد الصلاحيات تتطبق عليه */
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'ziru_engine') then create role ziru_engine nologin noinherit nobypassrls; end if;
end $$;
grant anon, authenticated to ziru_engine;
grant usage on schema engine to ziru_engine;
alter role ziru_engine set statement_timeout = '8s';
alter role ziru_engine set idle_in_transaction_session_timeout = '15s';
alter role ziru_engine set lock_timeout = '4s';

/* ---------- الفواتير: رقم متسلسل لكل محل بكل سنة، بلا فجوات ---------- */
create table engine.invoice_counters(
  shop_id text not null,
  year int not null,
  n int not null check (n > 0),
  primary key (shop_id, year)
);
create table engine.invoices(
  order_id text primary key references public.orders(id) on delete restrict,
  shop_id text not null,
  year int not null,
  n int not null check (n > 0),
  -- الفاتورة مثل ما انصدرت: تعديل المحل أو المنتج بعدين ما يغيّرها
  doc jsonb not null check (jsonb_typeof(doc) = 'object'),
  issued_at timestamptz not null default now(),
  issued_by uuid,
  unique (shop_id, year, n)
);

create function engine.issue_invoice(oid text, by_user uuid) returns engine.invoices language plpgsql security definer set search_path = ''
as $$
declare r engine.invoices; o public.orders; s public.shops; y int := extract(year from now() at time zone 'Asia/Baghdad')::int; k int;
begin
  select * into r from engine.invoices where order_id = oid;
  if found then return r; end if;
  -- قفل الطلب: ضغطتين طباعة بنفس اللحظة يرجعون نفس الرقم
  select * into o from public.orders where id = oid for update;
  if not found then raise exception 'order'; end if;
  select * into r from engine.invoices where order_id = oid;
  if found then return r; end if;
  if o.status not in ('ok','prep','ship','done') then raise exception 'early'; end if;
  select * into s from public.shops where id = o.shop_id;
  insert into engine.invoice_counters as c(shop_id, year, n) values (o.shop_id, y, 1)
    on conflict (shop_id, year) do update set n = c.n + 1 returning n into k;
  insert into engine.invoices(order_id, shop_id, year, n, doc, issued_by) values (oid, o.shop_id, y, k,
    o.data || jsonb_build_object('id', o.id, 'shopId', o.shop_id, 'created', floor(extract(epoch from o.created_at)*1000),
      'shop', jsonb_build_object('name', coalesce(s.name, o.data->>'shopName'), 'area', coalesce(s.area,''), 'phone', coalesce(s.phone,''))), by_user)
    returning * into r;
  return r;
end $$;

-- الفاتورة الصادرة ما تتعدل وما تنمسح، حتى من المحرّك نفسه
create function engine.frozen() returns trigger language plpgsql set search_path = '' as $$ begin raise exception 'frozen'; end $$;
create trigger invoices_frozen before update or delete on engine.invoices for each row execute function engine.frozen();
create trigger invoices_keep before truncate on engine.invoices for each statement execute function engine.frozen();

/* ---------- الطابعات: كل وحدة إلها رمز، والقاعدة تحفظ بصمته بس ---------- */
create table engine.printers(
  id uuid primary key default gen_random_uuid(),
  shop_id text not null references public.shops(id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  paper smallint not null default 80 check (paper in (58, 80)),
  -- وين تطبع وحدها: طلب جديد (ورقة تجهيز) أو قبول الطلب (فاتورة)
  auto text[] not null default '{ok}' check (auto <@ array['new','ok']),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  seen_at timestamptz,
  created_at timestamptz not null default now()
);
create index printers_shop on engine.printers(shop_id);

create table engine.print_jobs(
  id bigint generated always as identity primary key,
  printer_id uuid not null references engine.printers(id) on delete cascade,
  shop_id text not null,
  order_id text references public.orders(id) on delete cascade,
  kind text not null check (kind in ('ticket','invoice','test')),
  state text not null default 'wait' check (state in ('wait','sent','done','fail')),
  tries smallint not null default 0,
  lease uuid,
  lease_until timestamptz,
  error text not null default '' check (length(error) <= 200),
  created_at timestamptz not null default now(),
  done_at timestamptz,
  check ((kind = 'test') = (order_id is null))
);
create index print_jobs_next on engine.print_jobs(printer_id, id) where state in ('wait','sent');
create index print_jobs_time on engine.print_jobs(created_at);

-- الورقة اللي ينقطع عليها النت أو يخلص الورق ترجع للطابور، ولحد خمس محاولات
create function engine.next_job(pid uuid) returns engine.print_jobs language plpgsql security definer set search_path = ''
as $$
declare r engine.print_jobs;
begin
  update engine.print_jobs set state = 'fail', error = case when error = '' then 'ما وصل جواب من الطابعة' else error end
    where printer_id = pid and state = 'sent' and lease_until < now() and tries >= 5;
  update engine.print_jobs set state = 'sent', tries = tries + 1, lease = gen_random_uuid(), lease_until = now() + interval '90 seconds'
    where id = (select id from engine.print_jobs where printer_id = pid and (state = 'wait' or (state = 'sent' and lease_until < now())) order by id limit 1 for update skip locked)
    returning * into r;
  return r;
end $$;

-- المحرّك ما يقرا جدول الطلبات. ياخذ بيانات الورقة بس إذا هي بطابور نفس الطابعة، وحالتها sent
create function engine.job_doc(jid bigint, pid uuid) returns jsonb language sql stable security definer set search_path = ''
as $$ select o.data || jsonb_build_object('id', o.id, 'shopId', o.shop_id, 'status', o.status, 'created', floor(extract(epoch from o.created_at)*1000),
    'shop', jsonb_build_object('name', coalesce(s.name, o.data->>'shopName'), 'area', coalesce(s.area,''), 'phone', coalesce(s.phone,'')))
  from engine.print_jobs j join public.orders o on o.id = j.order_id left join public.shops s on s.id = o.shop_id
  where j.id = jid and j.printer_id = pid and j.state = 'sent' $$;
-- لصفحة التحقق: الحالة بس
create function engine.order_status(oid text) returns text language sql stable security definer set search_path = ''
as $$ select o.status from public.orders o join engine.invoices i on i.order_id = o.id where o.id = oid $$;

/* ---------- الطلب الجديد والحالة: طباعة وحدها، وخبر فوري للمحل والزبون ---------- */
create function engine.on_order() returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.status = old.status then return null; end if;
  if new.status in ('new','ok') then
    insert into engine.print_jobs(printer_id, shop_id, order_id, kind)
      select p.id, new.shop_id, new.id, case new.status when 'new' then 'ticket' else 'invoice' end from engine.printers p where p.shop_id = new.shop_id and new.status = any(p.auto);
  end if;
  -- أرقام بس، بلا اسم ولا موبايل ولا عنوان
  perform pg_notify('ziru', jsonb_build_object('order', new.id, 'shop', new.shop_id, 'user', new.user_id, 'status', new.status)::text);
  return null;
end $$;
create trigger orders_engine after insert or update of status on public.orders for each row execute function engine.on_order();

create function engine.on_job() returns trigger language plpgsql security definer set search_path = ''
as $$ begin perform pg_notify('ziru', jsonb_build_object('printer', new.printer_id)::text); return null; end $$;
create trigger print_jobs_tell after insert on engine.print_jobs for each row execute function engine.on_job();

/* ---------- سجل التدقيق: منو سوى شنو. إضافة بس ---------- */
create table engine.audit(
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid,
  shop_id text,
  action text not null check (action ~ '^[a-z_.]{3,40}$'),
  ref text not null default '' check (length(ref) <= 80),
  req text not null default '' check (length(req) <= 40)
);
create index audit_time on engine.audit(at desc);
create index audit_shop on engine.audit(shop_id, id desc);
create trigger audit_frozen before update or delete on engine.audit for each row execute function engine.frozen();
create trigger audit_keep before truncate on engine.audit for each statement execute function engine.frozen();

/* ---------- الصلاحيات ---------- */
alter table engine.invoice_counters enable row level security;
alter table engine.invoices enable row level security;
alter table engine.printers enable row level security;
alter table engine.print_jobs enable row level security;
alter table engine.audit enable row level security;
create policy "engine reads" on engine.invoices for select to ziru_engine using (true);
create policy "engine all" on engine.printers for all to ziru_engine using (true) with check (true);
create policy "engine all" on engine.print_jobs for all to ziru_engine using (true) with check (true);
create policy "engine reads" on engine.audit for select to ziru_engine using (true);
create policy "engine adds" on engine.audit for insert to ziru_engine with check (true);

revoke all on all tables in schema engine from public, anon, authenticated;
revoke all on all functions in schema engine from public, anon, authenticated;
grant select on engine.invoices to ziru_engine;
grant select, insert, update, delete on engine.printers to ziru_engine;
grant select, insert, update, delete on engine.print_jobs to ziru_engine;
grant select, insert on engine.audit to ziru_engine;
grant execute on function engine.issue_invoice(text, uuid), engine.next_job(uuid), engine.job_doc(bigint, uuid), engine.order_status(text) to ziru_engine;
