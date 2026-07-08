-- Run this in the Supabase SQL editor.
-- It creates database-backed roles and permissions for the app.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
    id uuid primary key,
    email text,
    full_name text,
    role text not null default 'client',
    display_name text,
    bio text,
    created_at timestamptz not null default now()
);

create table if not exists public.roles (
    id uuid primary key default gen_random_uuid(),
    name text not null unique,
    display_name text not null,
    description text,
    created_at timestamptz not null default now()
);

create table if not exists public.permissions (
    id uuid primary key default gen_random_uuid(),
    name text not null unique,
    display_name text not null,
    description text,
    created_at timestamptz not null default now()
);

create table if not exists public.role_permissions (
    role_id uuid not null references public.roles(id) on delete cascade,
    permission_id uuid not null references public.permissions(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (role_id, permission_id)
);

alter table public.profiles
    add column if not exists role_id uuid references public.roles(id);

alter table public.profiles
    add column if not exists role text not null default 'client';

insert into public.roles (name, display_name, description)
values
    ('client', 'Client', 'Can book services and view products.'),
    ('engineer', 'Engineer', 'Can create services/products, receive bookings, and view products.'),
    ('company', 'Company', 'Can create services/products, receive bookings, and view products.'),
    ('admin', 'Admin', 'Can access and manage everything.')
on conflict (name) do update set
    display_name = excluded.display_name,
    description = excluded.description;

insert into public.permissions (name, display_name, description)
values
    ('dashboard:view', 'View dashboard', 'Can open the dashboard.'),
    ('profile:update', 'Update profile', 'Can update their own profile.'),
    ('products:view', 'View products', 'Can browse available sound engineering products and services.'),
    ('products:create', 'Create products', 'Can create sound engineering products and services.'),
    ('bookings:create', 'Create bookings', 'Can book sound engineering services.'),
    ('bookings:view', 'View bookings', 'Can view bookings related to their account.'),
    ('users:manage', 'Manage users', 'Can change user roles and manage accounts.'),
    ('roles:manage', 'Manage roles', 'Can manage role access.')
on conflict (name) do update set
    display_name = excluded.display_name,
    description = excluded.description;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.name in (
    'dashboard:view',
    'profile:update',
    'products:view',
    'bookings:create'
)
where r.name = 'client'
on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.name in (
    'dashboard:view',
    'profile:update',
    'products:view',
    'products:create',
    'bookings:view'
)
where r.name = 'engineer'
on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.name in (
    'dashboard:view',
    'profile:update',
    'products:view',
    'products:create',
    'bookings:view'
)
where r.name = 'company'
on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
join public.permissions p on p.name in (
    'dashboard:view',
    'profile:update',
    'products:view',
    'products:create',
    'bookings:create',
    'bookings:view',
    'users:manage',
    'roles:manage'
)
where r.name = 'admin'
on conflict do nothing;

update public.profiles
set role_id = (select id from public.roles where name = 'client')
where role_id is null;

update public.profiles p
set role = r.name
from public.roles r
where p.role_id = r.id;

-- After running the script, make your own account an admin by replacing the email:
-- update public.profiles
-- set role_id = (select id from public.roles where name = 'admin')
-- where email = 'you@example.com';

create or replace function public.default_role_id()
returns uuid
language sql
stable
as $$
    select id from public.roles where name = 'client';
$$;

alter table public.profiles
    alter column role_id set default public.default_role_id();

create or replace function public.sync_profile_role()
returns trigger
language plpgsql
as $$
begin
    select name into new.role
    from public.roles
    where id = new.role_id;

    if new.role is null then
        new.role := 'client';
    end if;

    return new;
end;
$$;

drop trigger if exists sync_profile_role_before_write on public.profiles;

create trigger sync_profile_role_before_write
before insert or update of role_id on public.profiles
for each row
execute function public.sync_profile_role();

create or replace view public.profile_access as
select
    p.id,
    p.email,
    p.full_name,
    p.display_name,
    p.bio,
    p.created_at,
    r.name as role,
    r.name as role_name,
    r.display_name as role_display_name,
    coalesce(
        jsonb_agg(perm.name order by perm.name) filter (where perm.name is not null),
        '[]'::jsonb
    ) as permissions
from public.profiles p
left join public.roles r on r.id = p.role_id
left join public.role_permissions rp on rp.role_id = r.id
left join public.permissions perm on perm.id = rp.permission_id
group by p.id, r.id;
