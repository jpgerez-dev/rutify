-- =============================================================================
-- Feedback de diciembre: otros nombres de cada ejercicio para la búsqueda
--
-- alias:      los que carga el entrenador en la ficha ("camilla", "serrucho"…).
-- alias_base: los de la biblioteca. Los escribe el seed y se pueden corregir al
--             volver a correrlo sin tocar los del entrenador (mismo criterio que
--             nombre / nombre_es).
--
-- Columnas nuevas de una tabla que ya existe: heredan los grants y las políticas
-- RLS de public.ejercicios. El default constante no reescribe la tabla.
-- =============================================================================

alter table public.ejercicios
  add column alias text[] not null default '{}'
    constraint ejercicios_alias_cantidad check (cardinality(alias) <= 20),
  add column alias_base text[] not null default '{}';
