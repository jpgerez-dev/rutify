import { z } from "zod";

import { esFechaISOValida } from "@/lib/fechas";
import { vacioANulo } from "@/lib/texto";
import type { Tables, TablesInsert } from "@/types/database";

export const esquemaId = z.uuid("Identificador inválido.");

const textoOpcional = (max: number) => z.string().trim().max(max, `Máximo ${max} caracteres.`);

// -----------------------------------------------------------------------------
// Rutina (datos generales)
// -----------------------------------------------------------------------------

/** alumno_id vacío = plantilla (sin alumno). */
export const esquemaRutina = z.object({
  nombre: z.string().trim().min(1, "Ingresá un nombre.").max(120, "Máximo 120 caracteres."),
  alumno_id: z.union([z.uuid("Elegí un alumno."), z.literal("")]),
  fecha_inicio: z
    .string()
    .refine((v) => v === "" || esFechaISOValida(v), "Ingresá una fecha válida."),
  semanas: z
    .string()
    .trim()
    .refine(
      (v) => v === "" || (/^\d{1,2}$/.test(v) && Number(v) >= 1 && Number(v) <= 52),
      "Entre 1 y 52 semanas.",
    ),
  objetivo: textoOpcional(500),
  notas: textoOpcional(5000),
});

export type DatosRutina = z.infer<typeof esquemaRutina>;

export const VALORES_INICIALES_RUTINA: DatosRutina = {
  nombre: "",
  alumno_id: "",
  fecha_inicio: "",
  semanas: "",
  objetivo: "",
  notas: "",
};

export function aFilaRutina(datos: DatosRutina): TablesInsert<"rutinas"> {
  return {
    nombre: datos.nombre.trim(),
    alumno_id: vacioANulo(datos.alumno_id),
    // Las plantillas no tienen fecha de inicio.
    fecha_inicio: datos.alumno_id ? vacioANulo(datos.fecha_inicio) : null,
    semanas: datos.semanas.trim() === "" ? null : Number(datos.semanas),
    objetivo: vacioANulo(datos.objetivo),
    notas: vacioANulo(datos.notas),
  };
}

export function aValoresRutina(fila: Tables<"rutinas">): DatosRutina {
  return {
    nombre: fila.nombre,
    alumno_id: fila.alumno_id ?? "",
    fecha_inicio: fila.fecha_inicio ?? "",
    semanas: fila.semanas === null ? "" : String(fila.semanas),
    objetivo: fila.objetivo ?? "",
    notas: fila.notas ?? "",
  };
}

// -----------------------------------------------------------------------------
// Duplicar (copia para el mismo u otro alumno, guardar como plantilla o usar una)
// -----------------------------------------------------------------------------
export const esquemaDuplicar = esquemaRutina.pick({ nombre: true, alumno_id: true, fecha_inicio: true });
export type DatosDuplicar = z.infer<typeof esquemaDuplicar>;

const SUFIJO_COPIA = " (copia)";

/** "Fuerza enero" → "Fuerza enero (copia)", sin pasarse del máximo de 120. */
export function nombreCopia(nombre: string): string {
  return `${nombre.slice(0, 120 - SUFIJO_COPIA.length)}${SUFIJO_COPIA}`;
}

// -----------------------------------------------------------------------------
// Día
// -----------------------------------------------------------------------------
export const esquemaDia = z.object({
  nombre: z.string().trim().min(1, "Ingresá un nombre.").max(150, "Máximo 150 caracteres."),
  indicaciones: textoOpcional(2000),
});
export type DatosDia = z.infer<typeof esquemaDia>;

// -----------------------------------------------------------------------------
// Parámetros de un ejercicio dentro de un día
// Texto libre a propósito: "4", "10-12", "al fallo", "90 s", "RPE 8"…
// -----------------------------------------------------------------------------
export const esquemaParametros = z.object({
  series: textoOpcional(30),
  repeticiones: textoOpcional(30),
  rir: textoOpcional(30),
  descanso: textoOpcional(30),
  carga: textoOpcional(50),
  tecnica: textoOpcional(80),
  notas: textoOpcional(1000),
});
export type DatosParametros = z.infer<typeof esquemaParametros>;
export type CampoParametro = keyof DatosParametros;

export const CAMPOS_PARAMETROS = [
  "series",
  "repeticiones",
  "rir",
  "descanso",
  "carga",
  "tecnica",
  "notas",
] as const satisfies readonly CampoParametro[];

export type Parametros = { [K in CampoParametro]: string | null };

export function aFilaParametros(datos: DatosParametros): Parametros {
  return {
    series: vacioANulo(datos.series),
    repeticiones: vacioANulo(datos.repeticiones),
    rir: vacioANulo(datos.rir),
    descanso: vacioANulo(datos.descanso),
    carga: vacioANulo(datos.carga),
    tecnica: vacioANulo(datos.tecnica),
    notas: vacioANulo(datos.notas),
  };
}

export function aValoresParametros(p: Parametros): DatosParametros {
  return {
    series: p.series ?? "",
    repeticiones: p.repeticiones ?? "",
    rir: p.rir ?? "",
    descanso: p.descanso ?? "",
    carga: p.carga ?? "",
    tecnica: p.tecnica ?? "",
    notas: p.notas ?? "",
  };
}

/** Resumen corto para la lista: "4 × 10-12 · RIR 2 · 90 s · 20 kg". */
export function resumenParametros(p: Parametros): string {
  const volumen =
    p.series && p.repeticiones
      ? `${p.series} × ${p.repeticiones}`
      : p.series
        ? `${p.series} series`
        : p.repeticiones
          ? `${p.repeticiones} reps`
          : null;
  return [volumen, p.rir && `RIR ${p.rir}`, p.descanso, p.carga, p.tecnica]
    .filter(Boolean)
    .join(" · ");
}

// -----------------------------------------------------------------------------
// Progresión semanal
// -----------------------------------------------------------------------------
export const esquemaProgresion = z.object({
  semana: z.number().int().min(1, "Elegí la semana.").max(52, "Elegí la semana."),
  descripcion: z
    .string()
    .trim()
    .min(1, "Escribí qué cambia esa semana.")
    .max(1000, "Máximo 1000 caracteres."),
});
export type DatosProgresion = z.infer<typeof esquemaProgresion>;
