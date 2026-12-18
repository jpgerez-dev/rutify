import "server-only";

import { cache } from "react";

import { requerirUsuario } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

import { esquemaId } from "./esquemas";
import { nombreVisible } from "./utilidades";

export type EjercicioResumen = Pick<
  Tables<"ejercicios">,
  | "id"
  | "nombre"
  | "nombre_es"
  | "alias"
  | "alias_base"
  | "musculos_primarios"
  | "equipamiento"
  | "imagen_inicio"
  | "es_propio"
  | "favorito"
  | "archivado"
>;

/** PostgREST corta en 1000 filas por request (max_rows): se pide por páginas. */
const TAMANO_PAGINA = 1000;

const comparador = new Intl.Collator("es", { sensitivity: "base", numeric: true });

/**
 * Toda la biblioteca del entrenador (~900 ejercicios), ordenada por nombre.
 * La búsqueda y los filtros se hacen en el cliente (instantáneos, sin tildes).
 */
export async function listarEjercicios(): Promise<EjercicioResumen[]> {
  await requerirUsuario();
  const supabase = await crearClienteServidor();

  const ejercicios: EjercicioResumen[] = [];
  for (let desde = 0; ; desde += TAMANO_PAGINA) {
    const { data, error } = await supabase
      .from("ejercicios")
      .select(
        "id, nombre, nombre_es, alias, alias_base, musculos_primarios, equipamiento, imagen_inicio, es_propio, favorito, archivado",
      )
      .order("id")
      .range(desde, desde + TAMANO_PAGINA - 1);

    if (error) throw new Error(`No se pudieron cargar los ejercicios: ${error.message}`);
    ejercicios.push(...data);
    if (data.length < TAMANO_PAGINA) break;
  }

  return ejercicios.sort((a, b) => comparador.compare(nombreVisible(a), nombreVisible(b)));
}

/** Memoizado por request (lo usan generateMetadata y la página). */
export const obtenerEjercicio = cache(
  async (id: string): Promise<Tables<"ejercicios"> | null> => {
    if (!esquemaId.safeParse(id).success) return null;
    await requerirUsuario();
    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.from("ejercicios").select("*").eq("id", id).maybeSingle();

    if (error) throw new Error(`No se pudo cargar el ejercicio: ${error.message}`);
    return data;
  },
);

/** En cuántas rutinas (días) aparece el ejercicio. */
export async function contarUsosDeEjercicio(id: string): Promise<number> {
  await requerirUsuario();
  const supabase = await crearClienteServidor();
  const { count, error } = await supabase
    .from("rutina_ejercicios")
    .select("id", { count: "exact", head: true })
    .eq("ejercicio_id", id);

  if (error) throw new Error(`No se pudo contar el uso del ejercicio: ${error.message}`);
  return count ?? 0;
}
