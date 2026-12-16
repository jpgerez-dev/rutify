"use server";

import { revalidatePath } from "next/cache";

import {
  exito,
  fallo,
  falloValidacion,
  mensajeErrorBD,
  type ResultadoAccion,
} from "@/lib/acciones";
import { requerirUsuario } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/server";

import {
  aFilaParametros,
  aFilaRutina,
  esquemaDia,
  esquemaDuplicar,
  esquemaId,
  esquemaParametros,
  esquemaProgresion,
  esquemaRutina,
  type DatosDia,
  type DatosDuplicar,
  type DatosParametros,
  type DatosProgresion,
  type DatosRutina,
} from "./esquemas";

type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>;

const RUTINA_NO_ENCONTRADA = "No encontramos la rutina. Puede que se haya borrado.";
const DIA_NO_ENCONTRADO = "No encontramos el día. Puede que se haya borrado.";
const EJERCICIO_NO_ENCONTRADO = "No encontramos el ejercicio en la rutina. Puede que se haya quitado.";
const MAX_REINTENTOS_ORDEN = 3;

function idsValidos(...ids: string[]): boolean {
  return ids.every((id) => esquemaId.safeParse(id).success);
}

/** Cambió el contenido de una rutina: se refresca el constructor y los listados. */
function revalidarRutina(alumnoId?: string | null) {
  revalidatePath("/rutinas/[id]", "page");
  revalidatePath("/rutinas");
  if (alumnoId) revalidatePath(`/alumnos/${alumnoId}`);
}

/**
 * Inserta una fila con `orden` = último + 1. El orden es único (deferrable):
 * si dos altas chocan, se reintenta con el siguiente número. `mensajePadreInexistente`
 * se usa si la FK falla (el padre se borró o no es del entrenador).
 */
async function insertarAlFinal(
  calcularOrden: () => Promise<{ orden: number } | { error: string }>,
  insertar: (orden: number) => PromiseLike<{ error: { code?: string; message: string } | null }>,
  mensajePadreInexistente: string,
): Promise<ResultadoAccion> {
  for (let intento = 0; intento < MAX_REINTENTOS_ORDEN; intento++) {
    const siguiente = await calcularOrden();
    if ("error" in siguiente) return fallo(siguiente.error);
    const { error } = await insertar(siguiente.orden);
    if (!error) return exito();
    if (error.code === "23503") return fallo(mensajePadreInexistente);
    if (error.code !== "23505") return fallo(mensajeErrorBD(error));
  }
  return fallo("No se pudo agregar. Probá de nuevo.");
}

// -----------------------------------------------------------------------------
// Rutina
// -----------------------------------------------------------------------------
export async function crearRutina(datos: DatosRutina): Promise<ResultadoAccion<{ id: string }>> {
  await requerirUsuario();
  const validacion = esquemaRutina.safeParse(datos);
  if (!validacion.success) return falloValidacion(validacion.error);

  const supabase = await crearClienteServidor();
  const fila = aFilaRutina(validacion.data);
  const { data, error } = await supabase.from("rutinas").insert(fila).select("id").single();

  if (error) {
    if (error.code === "23503") return fallo("No encontramos el alumno. Puede que se haya borrado.");
    return fallo(mensajeErrorBD(error));
  }

  revalidarRutina(fila.alumno_id);
  return exito({ id: data.id });
}

export async function actualizarRutina(
  id: string,
  datos: DatosRutina,
): Promise<ResultadoAccion<{ id: string }>> {
  await requerirUsuario();
  if (!idsValidos(id)) return fallo("Rutina inválida.");
  const validacion = esquemaRutina.safeParse(datos);
  if (!validacion.success) return falloValidacion(validacion.error);

  const supabase = await crearClienteServidor();
  const fila = aFilaRutina(validacion.data);
  const { data, error } = await supabase
    .from("rutinas")
    .update(fila)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) {
    if (error.code === "23503") return fallo("No encontramos el alumno. Puede que se haya borrado.");
    return fallo(mensajeErrorBD(error));
  }
  if (!data) return fallo(RUTINA_NO_ENCONTRADA);

  revalidarRutina(fila.alumno_id);
  revalidatePath("/alumnos/[id]", "page");
  return exito({ id });
}

/** Borra la rutina con sus días, ejercicios y progresiones (cascada). */
export async function eliminarRutina(id: string): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!idsValidos(id)) return fallo("Rutina inválida.");

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("rutinas")
    .delete()
    .eq("id", id)
    .select("alumno_id");

  if (error) return fallo(mensajeErrorBD(error));
  if (data.length === 0) return fallo(RUTINA_NO_ENCONTRADA);

  revalidarRutina(data[0]?.alumno_id);
  return exito();
}

/**
 * Copia la rutina entera (días, ejercicios con sus parámetros y progresión) para
 * un alumno o como plantilla. La copia recuerda de cuál salió (origen_id).
 */
export async function duplicarRutina(
  rutinaId: string,
  datos: DatosDuplicar,
): Promise<ResultadoAccion<{ id: string }>> {
  await requerirUsuario();
  if (!idsValidos(rutinaId)) return fallo("Rutina inválida.");
  const validacion = esquemaDuplicar.safeParse(datos);
  if (!validacion.success) return falloValidacion(validacion.error);
  const { nombre, alumno_id, fecha_inicio } = validacion.data;

  const supabase = await crearClienteServidor();
  const { data: id, error } = await supabase.rpc("duplicar_rutina", {
    p_rutina_id: rutinaId,
    p_nombre: nombre,
    // undefined = el default de la función (null): plantilla / sin fecha.
    p_alumno_id: alumno_id || undefined,
    p_fecha_inicio: (alumno_id && fecha_inicio) || undefined,
  });

  if (error) {
    if (error.code === "P0002") return fallo(RUTINA_NO_ENCONTRADA);
    if (error.code === "23503") return fallo("No encontramos al alumno. Puede que se haya borrado.");
    return fallo(mensajeErrorBD(error));
  }

  revalidarRutina(alumno_id);
  return exito({ id });
}

// -----------------------------------------------------------------------------
// Días
// -----------------------------------------------------------------------------
async function ultimoOrdenDia(supabase: ClienteServidor, rutinaId: string) {
  const { data, error } = await supabase
    .from("rutina_dias")
    .select("orden")
    .eq("rutina_id", rutinaId)
    .order("orden", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { error: mensajeErrorBD(error) };
  return { orden: data ? data.orden + 1 : 0 };
}

export async function agregarDia(rutinaId: string): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!idsValidos(rutinaId)) return fallo("Rutina inválida.");

  const supabase = await crearClienteServidor();
  const { count, error: errorConteo } = await supabase
    .from("rutina_dias")
    .select("id", { count: "exact", head: true })
    .eq("rutina_id", rutinaId);
  if (errorConteo) return fallo(mensajeErrorBD(errorConteo));

  const resultado = await insertarAlFinal(
    () => ultimoOrdenDia(supabase, rutinaId),
    (orden) =>
      supabase
        .from("rutina_dias")
        .insert({ rutina_id: rutinaId, orden, nombre: `Día ${(count ?? 0) + 1}` }),
    RUTINA_NO_ENCONTRADA,
  );
  if (!resultado.ok) return resultado;

  revalidarRutina();
  return exito();
}

export async function actualizarDia(diaId: string, datos: DatosDia): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!idsValidos(diaId)) return fallo("Día inválido.");
  const validacion = esquemaDia.safeParse(datos);
  if (!validacion.success) return falloValidacion(validacion.error);

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("rutina_dias")
    .update({
      nombre: validacion.data.nombre,
      indicaciones: validacion.data.indicaciones || null,
    })
    .eq("id", diaId)
    .select("id")
    .maybeSingle();

  if (error) return fallo(mensajeErrorBD(error));
  if (!data) return fallo(DIA_NO_ENCONTRADO);

  revalidarRutina();
  return exito();
}

/** Borra el día y sus ejercicios (cascada). */
export async function eliminarDia(diaId: string): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!idsValidos(diaId)) return fallo("Día inválido.");

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("rutina_dias").delete().eq("id", diaId).select("id");

  if (error) return fallo(mensajeErrorBD(error));
  if (data.length === 0) return fallo(DIA_NO_ENCONTRADO);

  revalidarRutina();
  return exito();
}

/** `ids`: todos los días de la rutina en el orden nuevo. */
export async function reordenarDias(rutinaId: string, ids: string[]): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!idsValidos(rutinaId, ...ids) || ids.length === 0 || new Set(ids).size !== ids.length) {
    return fallo("Orden inválido.");
  }

  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("reordenar_dias", { p_rutina_id: rutinaId, p_ids: ids });
  if (error) {
    return fallo(error.code === "23505" ? "La rutina cambió mientras la ordenabas. Probá de nuevo." : mensajeErrorBD(error));
  }

  revalidarRutina();
  return exito();
}

// -----------------------------------------------------------------------------
// Ejercicios de un día
// -----------------------------------------------------------------------------
async function ultimoOrdenEjercicio(supabase: ClienteServidor, diaId: string) {
  const { data, error } = await supabase
    .from("rutina_ejercicios")
    .select("orden")
    .eq("dia_id", diaId)
    .order("orden", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) return { error: mensajeErrorBD(error) };
  return { orden: data ? data.orden + 1 : 0 };
}

/** Agrega el ejercicio al final del día, sin parámetros (se cargan después). */
export async function agregarEjercicioADia(
  diaId: string,
  ejercicioId: string,
): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!idsValidos(diaId, ejercicioId)) return fallo("Datos inválidos.");

  const supabase = await crearClienteServidor();
  const resultado = await insertarAlFinal(
    () => ultimoOrdenEjercicio(supabase, diaId),
    (orden) =>
      supabase
        .from("rutina_ejercicios")
        .insert({ dia_id: diaId, ejercicio_id: ejercicioId, orden }),
    "No encontramos el día o el ejercicio. Puede que se hayan borrado.",
  );
  if (!resultado.ok) return resultado;

  revalidarRutina();
  return exito();
}

export async function actualizarParametros(
  id: string,
  datos: DatosParametros,
): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!idsValidos(id)) return fallo("Ejercicio inválido.");
  const validacion = esquemaParametros.safeParse(datos);
  if (!validacion.success) return falloValidacion(validacion.error);

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("rutina_ejercicios")
    .update(aFilaParametros(validacion.data))
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) return fallo(mensajeErrorBD(error));
  if (!data) return fallo(EJERCICIO_NO_ENCONTRADO);

  revalidarRutina();
  return exito();
}

export async function quitarEjercicio(id: string): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!idsValidos(id)) return fallo("Ejercicio inválido.");

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("rutina_ejercicios").delete().eq("id", id).select("id");

  if (error) return fallo(mensajeErrorBD(error));
  if (data.length === 0) return fallo(EJERCICIO_NO_ENCONTRADO);

  revalidarRutina();
  return exito();
}

/** `ids`: todos los ejercicios del día en el orden nuevo. */
export async function reordenarEjercicios(diaId: string, ids: string[]): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!idsValidos(diaId, ...ids) || ids.length === 0 || new Set(ids).size !== ids.length) {
    return fallo("Orden inválido.");
  }

  const supabase = await crearClienteServidor();
  const { error } = await supabase.rpc("reordenar_ejercicios", { p_dia_id: diaId, p_ids: ids });
  if (error) {
    return fallo(error.code === "23505" ? "El día cambió mientras lo ordenabas. Probá de nuevo." : mensajeErrorBD(error));
  }

  revalidarRutina();
  return exito();
}

// -----------------------------------------------------------------------------
// Progresión semanal
// -----------------------------------------------------------------------------
export async function agregarProgresion(
  rutinaId: string,
  datos: DatosProgresion,
): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!idsValidos(rutinaId)) return fallo("Rutina inválida.");
  const validacion = esquemaProgresion.safeParse(datos);
  if (!validacion.success) return falloValidacion(validacion.error);

  const supabase = await crearClienteServidor();
  const { data: ultima, error: errorOrden } = await supabase
    .from("rutina_progresiones")
    .select("orden")
    .eq("rutina_id", rutinaId)
    .eq("semana", validacion.data.semana)
    .order("orden", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (errorOrden) return fallo(mensajeErrorBD(errorOrden));

  const { error } = await supabase.from("rutina_progresiones").insert({
    rutina_id: rutinaId,
    semana: validacion.data.semana,
    descripcion: validacion.data.descripcion,
    orden: ultima ? ultima.orden + 1 : 0,
  });
  if (error) {
    return fallo(error.code === "23503" ? RUTINA_NO_ENCONTRADA : mensajeErrorBD(error));
  }

  revalidarRutina();
  return exito();
}

export async function eliminarProgresion(id: string): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!idsValidos(id)) return fallo("Progresión inválida.");

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("rutina_progresiones").delete().eq("id", id).select("id");

  if (error) return fallo(mensajeErrorBD(error));
  if (data.length === 0) return fallo("No encontramos esa progresión. Puede que ya se haya borrado.");

  revalidarRutina();
  return exito();
}
