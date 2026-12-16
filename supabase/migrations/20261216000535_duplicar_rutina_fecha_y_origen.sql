-- =============================================================================
-- Etapa 5: duplicar rutinas y plantillas
--
-- 1. duplicar_rutina recibe la fecha de inicio: la base está en UTC y
--    current_date daba "mañana" a partir de las 21 h de Argentina. Además, al
--    copiar para un alumno, el entrenador elige cuándo empieza.
-- 2. rutinas.origen_id pasa a FK compuesta con entrenador_id, como el resto de
--    las FK entre tablas propias: nunca puede apuntar a una rutina de otro
--    entrenador. Al borrar el origen solo se anula origen_id.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. duplicar_rutina(p_rutina_id, p_alumno_id?, p_nombre?, p_fecha_inicio?)
-- -----------------------------------------------------------------------------
drop function public.duplicar_rutina(uuid, uuid, text);

create function public.duplicar_rutina(
  p_rutina_id uuid,
  p_alumno_id uuid default null,
  p_nombre text default null,
  p_fecha_inicio date default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_nueva_id uuid;
begin
  insert into public.rutinas (alumno_id, nombre, objetivo, fecha_inicio, semanas, notas, origen_id)
  select
    p_alumno_id,
    coalesce(nullif(trim(p_nombre), ''), r.nombre),
    r.objetivo,
    -- Las plantillas (sin alumno) no tienen fecha de inicio.
    case when p_alumno_id is null then null else p_fecha_inicio end,
    r.semanas,
    r.notas,
    r.id
  from public.rutinas r
  where r.id = p_rutina_id
  returning id into v_nueva_id;

  if v_nueva_id is null then
    raise exception 'Rutina no encontrada' using errcode = 'P0002';
  end if;

  -- Días: se mapean por "orden", que es único dentro de cada rutina.
  with dias_origen as (
    select id, orden, nombre, indicaciones
    from public.rutina_dias
    where rutina_id = p_rutina_id
  ),
  dias_nuevos as (
    insert into public.rutina_dias (rutina_id, orden, nombre, indicaciones)
    select v_nueva_id, orden, nombre, indicaciones
    from dias_origen
    returning id, orden
  )
  insert into public.rutina_ejercicios
    (dia_id, ejercicio_id, orden, series, repeticiones, rir, descanso, carga, tecnica, notas)
  select
    dn.id, e.ejercicio_id, e.orden, e.series, e.repeticiones, e.rir,
    e.descanso, e.carga, e.tecnica, e.notas
  from dias_nuevos dn
  join dias_origen d on d.orden = dn.orden
  join public.rutina_ejercicios e on e.dia_id = d.id;

  insert into public.rutina_progresiones (rutina_id, semana, orden, descripcion)
  select v_nueva_id, semana, orden, descripcion
  from public.rutina_progresiones
  where rutina_id = p_rutina_id;

  return v_nueva_id;
end;
$$;

revoke execute on function public.duplicar_rutina(uuid, uuid, text, date) from public, anon;
grant execute on function public.duplicar_rutina(uuid, uuid, text, date) to authenticated;

-- -----------------------------------------------------------------------------
-- 2. rutinas.origen_id → FK compuesta (origen_id, entrenador_id)
-- -----------------------------------------------------------------------------
alter table public.rutinas drop constraint rutinas_origen_id_fkey;

alter table public.rutinas
  add constraint rutinas_origen_fkey
  foreign key (origen_id, entrenador_id)
  references public.rutinas (id, entrenador_id)
  on delete set null (origen_id);

-- El índice tiene que empezar por las columnas de la FK (búsquedas al borrar el origen).
drop index public.rutinas_origen_idx;
create index rutinas_origen_idx on public.rutinas (origen_id, entrenador_id);
