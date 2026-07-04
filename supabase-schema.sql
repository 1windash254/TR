-- Esquema de base de datos para Dojo Team Ramirez
-- Ejecuta este script completo en Supabase: Panel > SQL Editor > New query > Run
-- Si ya habías corrido una versión anterior de este archivo, puedes correr este
-- de nuevo sin problema: usa "if not exists" y reemplaza las políticas viejas.

create extension if not exists "pgcrypto";

-- ATLETAS
create table if not exists athletes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  doc_id text,
  birth_date date,
  sex text,
  weight numeric,
  height numeric,
  belt text default 'Blanco',
  category text default 'Infantil',
  join_date date,
  instructor text,
  phone text,
  email text,
  address text,
  parent_name text,
  parent_phone text,
  medical_notes text,
  allergies text,
  status text default 'Activo',
  photo_color text default '#C81E3A',
  created_at timestamptz default now()
);

-- HORARIOS
create table if not exists schedules (
  id uuid primary key default gen_random_uuid(),
  group_name text not null,
  instructor text,
  day text not null,
  start_time text,
  end_time text,
  category text,
  level text,
  max_capacity int,
  room text,
  created_at timestamptz default now()
);

-- PAGOS
create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  athlete_id uuid references athletes(id) on delete cascade,
  concept text default 'Mensualidad',
  amount numeric not null default 0,
  payment_date date,
  due_date date,
  status text default 'Pendiente',
  created_at timestamptz default now()
);

-- ASISTENCIA
create table if not exists attendance (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  time text,
  athlete_id uuid references athletes(id) on delete cascade,
  instructor text,
  class text,
  status text default 'Presente',
  created_at timestamptz default now()
);

-- CONFIGURACIÓN DE LA APP (cinturones, categorías, instructores, niveles,
-- tipos de clase, conceptos de pago). Cada fila guarda una lista editable
-- desde la pestaña "Configuración" de la app, en vez de estar fija en el código.
create table if not exists app_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default now()
);

-- Índices útiles para búsquedas y filtros frecuentes
create index if not exists idx_payments_athlete on payments(athlete_id);
create index if not exists idx_attendance_athlete on attendance(athlete_id);
create index if not exists idx_attendance_date on attendance(date);

-- =========================================================
-- SEGURIDAD (RLS)
-- Ahora la app usa Supabase Auth: solo alguien con sesión iniciada
-- (un usuario que tú creaste en Authentication > Users) puede leer o
-- escribir datos. La llave "anon" que va en el frontend ya NO alcanza
-- por sí sola para acceder a los datos.
-- =========================================================

alter table athletes enable row level security;
alter table schedules enable row level security;
alter table payments enable row level security;
alter table attendance enable row level security;
alter table app_config enable row level security;

drop policy if exists "Permitir todo (athletes)" on athletes;
drop policy if exists "Permitir todo (schedules)" on schedules;
drop policy if exists "Permitir todo (payments)" on payments;
drop policy if exists "Permitir todo (attendance)" on attendance;

drop policy if exists "Autenticados (athletes)" on athletes;
drop policy if exists "Autenticados (schedules)" on schedules;
drop policy if exists "Autenticados (payments)" on payments;
drop policy if exists "Autenticados (attendance)" on attendance;
drop policy if exists "Autenticados (app_config)" on app_config;

create policy "Autenticados (athletes)" on athletes
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "Autenticados (schedules)" on schedules
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "Autenticados (payments)" on payments
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "Autenticados (attendance)" on attendance
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "Autenticados (app_config)" on app_config
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- =========================================================
-- IMPORTANTE — crear tu usuario de acceso
-- Este script NO crea ningún usuario. Para poder entrar a la app:
--   1. Ve a Authentication > Users en el panel de Supabase.
--   2. Haz clic en "Add user" > "Create new user".
--   3. Pon tu correo y una contraseña, y marca "Auto Confirm User".
--   4. Con ese correo y contraseña inicias sesión en la app.
-- Puedes crear un usuario por cada instructor/administrador que necesite entrar.
-- =========================================================
