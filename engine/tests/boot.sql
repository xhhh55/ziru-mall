-- اللي يوفره Supabase قبل ترقياتنا: الأدوار، auth.uid()، ومخزن الملفات. للفحص بس
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; grant usage on schema auth to anon, authenticated, service_role; grant usage on schema public to anon, authenticated, service_role;
create table auth.users(id uuid primary key default gen_random_uuid(), email text, last_sign_in_at timestamptz);
create table auth.sessions(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, created_at timestamptz not null default now(), not_after timestamptz, aal text not null default 'aal1', user_agent text, ip inet);
create table auth.mfa_factors(id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, status text not null default 'verified', created_at timestamptz not null default now());
create function auth.lab_session() returns trigger language plpgsql as $$ begin insert into auth.sessions(id, user_id, user_agent, ip) values (md5(new.id::text)::uuid, new.id, 'Mozilla/5.0 (Windows NT 10.0) Chrome/140.0', '10.0.0.1'); return null; end $$;
create trigger lab_session after insert on auth.users for each row execute function auth.lab_session();
create function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
create publication supabase_realtime;
create schema storage;
create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:array_length(string_to_array(name,'/'),1)-1] $$;
create function storage.filename(name text) returns text language sql immutable as $$ select (string_to_array(name,'/'))[array_length(string_to_array(name,'/'),1)] $$;
