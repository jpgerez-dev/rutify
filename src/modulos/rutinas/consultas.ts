import "server-only";

import { cache } from "react";

import { requerirUsuario } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

import { esquemaId, type Parametros } from "./esquemas";

export type RutinaResumen = {
  id: string;
  nombre: string;
  alumno: { id: string; nombre: string; apellido: string } | null;
  fecha_inicio: string | null;
  semanas: number | null;
  cantidadDias: number;
  updated_at: string;
};

export async function listarRutinas(): Promise<RutinaResumen[]> {
  await requerirUsuario();
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("rutinas")
    .select(
      "id, nombre, fecha_inicio, semanas, updated_at, alumno:alumnos(id, nombre, apellido), dias:rutina_dias(count)",
    )
    .order("updated_at", { ascending: false });

  if (error) throw new Error(`No se pudieron cargar las rutinas: ${error.message}`);
  return data.map(({ dias, ...rutina }) => ({ ...rutina, cantidadDias: dias[0]?.count ?? 0 }));
}

export type RutinaDeAlumno = {
  id: string;
  nombre: string;
  fecha_inicio: string | null;
  semanas: number | null;
  created_at: string;
  cantidadDias: number;
};

/** Todas las rutinas de un alumno, para su ficha (el orden del historial se arma con ordenarHistorial). */
export async function listarRutinasDeAlumno(alumnoId: string): Promise<RutinaDeAlumno[]> {
  if (!esquemaId.safeParse(alumnoId).success) return [];
  await requerirUsuario();
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("rutinas")
    .select("id, nombre, fecha_inicio, semanas, created_at, dias:rutina_dias(count)")
    .eq("alumno_id", alumnoId)
    .order("fecha_inicio", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false });

  if (error) throw new Error(`No se pudieron cargar las rutinas del alumno: ${error.message}`);
  return data.map(({ dias, ...rutina }) => ({ ...rutina, cantidadDias: dias[0]?.count ?? 0 }));
}

export type EjercicioDeDia = Parametros & {
  id: string;
  orden: number;
  ejercicio: Pick<
    Tables<"ejercicios">,
    | "id"
    | "nombre"
    | "nombre_es"
    | "imagen_inicio"
    | "imagen_fin"
    | "musculos_primarios"
    | "equipamiento"
  >;
};

export type DiaDeRutina = {
  id: string;
  orden: number;
  nombre: string;
  indicaciones: string | null;
  ejercicios: EjercicioDeDia[];
};

export type Progresion = Pick<Tables<"rutina_progresiones">, "id" | "semana" | "orden" | "descripcion">;

export type RutinaCompleta = Tables<"rutinas"> & {
  alumno: { id: string; nombre: string; apellido: string } | null;
  /** Rutina o plantilla de la que salió esta copia (null si no es copia o se borró). */
  origen: { id: string; nombre: string; esPlantilla: boolean } | null;
  dias: DiaDeRutina[];
  progresiones: Progresion[];
};

const porOrden = (a: { orden: number }, b: { orden: number }) => a.orden - b.orden;

/** Rutina con días, ejercicios (en orden) y progresiones. Memoizada por request. */
export const obtenerRutina = cache(async (id: string): Promise<RutinaCompleta | null> => {
  if (!esquemaId.safeParse(id).success) return null;
  await requerirUsuario();
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("rutinas")
    .select(
      `*,
      alumno:alumnos(id, nombre, apellido),
      dias:rutina_dias(id, orden, nombre, indicaciones,
        ejercicios:rutina_ejercicios(id, orden, series, repeticiones, rir, descanso, carga, tecnica, notas,
          ejercicio:ejercicios(id, nombre, nombre_es, imagen_inicio, imagen_fin, musculos_primarios, equipamiento))),
      progresiones:rutina_progresiones(id, semana, orden, descripcion)`,
    )
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`No se pudo cargar la rutina: ${error.message}`);
  if (!data) return null;

  // Aparte: el embed de una FK a la misma tabla es ambiguo en PostgREST.
  let origen: RutinaCompleta["origen"] = null;
  if (data.origen_id) {
    const { data: fila, error: errorOrigen } = await supabase
      .from("rutinas")
      .select("id, nombre, alumno_id")
      .eq("id", data.origen_id)
      .maybeSingle();
    if (errorOrigen) throw new Error(`No se pudo cargar la rutina: ${errorOrigen.message}`);
    if (fila) origen = { id: fila.id, nombre: fila.nombre, esPlantilla: fila.alumno_id === null };
  }

  const dias: DiaDeRutina[] = data.dias
    .map((dia) => ({
      ...dia,
      ejercicios: dia.ejercicios
        .filter((e): e is typeof e & { ejercicio: NonNullable<typeof e.ejercicio> } => e.ejercicio !== null)
        .sort(porOrden),
    }))
    .sort(porOrden);

  return {
    ...data,
    origen,
    dias,
    progresiones: [...data.progresiones].sort((a, b) => a.semana - b.semana || a.orden - b.orden),
  };
});
