-- =============================================================================
-- E-commerce API — Supabase (PostgreSQL) Schema
-- Ejecutá este script completo en el SQL Editor de tu proyecto Supabase.
-- =============================================================================

-- Extensión para gen_random_uuid() (ya habilitada en Supabase por defecto)
create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. Tabla de usuarios
-- -----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text,
  phone text,
  address jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_email on public.users (email);

-- -----------------------------------------------------------------------------
-- 2. Tabla de códigos de autenticación (passwordless via email)
-- -----------------------------------------------------------------------------
create table if not exists public.auth_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  email text not null,
  code text not null,
  expires_at timestamptz not null,
  used boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_auth_codes_email_code
  on public.auth_codes (email, code)
  where used = false;

-- -----------------------------------------------------------------------------
-- 3. Tabla de órdenes de compra
-- -----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  product_id text not null,
  product_snapshot jsonb not null,
  additional_info jsonb not null default '{}'::jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'rejected', 'cancelled')),
  external_payment_id text,
  mp_preference_id text,
  mp_init_point text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_user_id on public.orders (user_id);
create index if not exists idx_orders_status on public.orders (status);

-- -----------------------------------------------------------------------------
-- Trigger automático para mantener updated_at al día
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_users_updated_at on public.users;
create trigger trg_users_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Row Level Security (el backend usa service_role y saltea RLS automáticamente)
-- -----------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.auth_codes enable row level security;
alter table public.orders enable row level security;
