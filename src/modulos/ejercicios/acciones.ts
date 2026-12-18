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
  aFilaEjercicio,
  esquemaEjercicio,
  esquemaId,
  esquemaImagenesEjercicio,
  type DatosEjercicio,
  type ImagenesEjercicio,
} from "./esquemas";
import {
  BUCKET_EJERCICIOS,
  POSICIONES_IMAGEN,
  esDeUsuario,
  esPathImagenPropia,
} from "./utilidades";

type ClienteServidor = Awaited<ReturnType<typeof crearClienteServidor>>;

const FOTOS_INVALIDAS = "Las fotos no son válidas. Volvé a elegirlas.";
const NO_ENCONTRADO = "No encontramos el ejercicio. Puede que se haya borrado.";

function revalidarEjercicio(id?: string) {
  revalidatePath("/ejercicios");
  if (id) revalidatePath(`/ejercicios/${id}`);
}

/** Borra fotos propias que ya no se usan. Si falla no pasa nada grave (quedan huérfanas). */
async function borrarFotos(supabase: ClienteServidor, paths: string[]) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(BUCKET_EJERCICIOS).remove(paths);
  if (error) console.error("No se pudieron borrar fotos de ejercicios:", error.message);
}

export async function crearEjercicio(
  id: string,
  datos: DatosEjercicio,
  imagenes: ImagenesEjercicio,
): Promise<ResultadoAccion<{ id: string }>> {
  const usuario = await requerirUsuario();
  if (!esquemaId.safeParse(id).success) return fallo("Ejercicio inválido.");
  const validacion = esquemaEjercicio.safeParse(datos);
  if (!validacion.success) return falloValidacion(validacion.error);
  const fotos = esquemaImagenesEjercicio.safeParse(imagenes);
  if (!fotos.success) return fallo(FOTOS_INVALIDAS);

  // Las fotos de un ejercicio nuevo solo pueden ser las que se acaban de subir.
  for (const posicion of POSICIONES_IMAGEN) {
    const path = fotos.data[`imagen_${posicion}`];
    if (path !== null && !esPathImagenPropia(path, usuario.id, id, posicion)) {
      return fallo(FOTOS_INVALIDAS);
    }
  }

  const supabase = await crearClienteServidor();
  const nombre = validacion.data.nombre.trim();
  const { error } = await supabase.from("ejercicios").insert({
    ...aFilaEjercicio(validacion.data, true),
    nombre,
    id,
    es_propio: true,
    imagen_inicio: fotos.data.imagen_inicio,
    imagen_fin: fotos.data.imagen_fin,
  });

  if (error) {
    // Reintento de un alta que ya se había guardado (se perdió la respuesta): el
    // formulario reusa el id, así que es el mismo ejercicio y no hay que duplicarlo.
    if (error.code === "23505") {
      const { data: existente } = await supabase
        .from("ejercicios")
        .select("es_propio, nombre")
        .eq("id", id)
        .maybeSingle();
      if (existente?.es_propio && existente.nombre === nombre) {
        revalidarEjercicio();
        return exito({ id });
      }
    }
    return fallo(mensajeErrorBD(error));
  }

  revalidarEjercicio();
  return exito({ id });
}

export async function actualizarEjercicio(
  id: string,
  datos: DatosEjercicio,
  imagenes: ImagenesEjercicio,
): Promise<ResultadoAccion<{ id: string }>> {
  const usuario = await requerirUsuario();
  if (!esquemaId.safeParse(id).success) return fallo("Ejercicio inválido.");
  const validacion = esquemaEjercicio.safeParse(datos);
  if (!validacion.success) return falloValidacion(validacion.error);
  const fotos = esquemaImagenesEjercicio.safeParse(imagenes);
  if (!fotos.success) return fallo(FOTOS_INVALIDAS);

  const supabase = await crearClienteServidor();
  const { data: actual, error: errorLectura } = await supabase
    .from("ejercicios")
    .select("es_propio, imagen_inicio, imagen_fin")
    .eq("id", id)
    .maybeSingle();

  if (errorLectura) return fallo(mensajeErrorBD(errorLectura));
  if (!actual) return fallo(NO_ENCONTRADO);

  // Cada foto puede quedar como estaba, quitarse o ser una recién subida.
  for (const posicion of POSICIONES_IMAGEN) {
    const path = fotos.data[`imagen_${posicion}`];
    const valida =
      path === null ||
      path === actual[`imagen_${posicion}`] ||
      esPathImagenPropia(path, usuario.id, id, posicion);
    if (!valida) return fallo(FOTOS_INVALIDAS);
  }

  const { data, error } = await supabase
    .from("ejercicios")
    .update({
      ...aFilaEjercicio(validacion.data, actual.es_propio),
      imagen_inicio: fotos.data.imagen_inicio,
      imagen_fin: fotos.data.imagen_fin,
    })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) return fallo(mensajeErrorBD(error));
  if (!data) return fallo(NO_ENCONTRADO);

  const nuevas = new Set([fotos.data.imagen_inicio, fotos.data.imagen_fin]);
  await borrarFotos(
    supabase,
    [actual.imagen_inicio, actual.imagen_fin].filter(
      (path): path is string => esDeUsuario(path, usuario.id) && !nuevas.has(path),
    ),
  );

  revalidarEjercicio(id);
  return exito({ id });
}

export async function marcarFavorito(id: string, favorito: boolean): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!esquemaId.safeParse(id).success) return fallo("Ejercicio inválido.");

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("ejercicios")
    .update({ favorito })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) return fallo(mensajeErrorBD(error));
  if (!data) return fallo(NO_ENCONTRADO);

  revalidarEjercicio(id);
  return exito();
}

export async function archivarEjercicio(id: string, archivado: boolean): Promise<ResultadoAccion> {
  await requerirUsuario();
  if (!esquemaId.safeParse(id).success) return fallo("Ejercicio inválido.");

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase
    .from("ejercicios")
    .update({ archivado })
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) return fallo(mensajeErrorBD(error));
  if (!data) return fallo(NO_ENCONTRADO);

  revalidarEjercicio(id);
  return exito();
}

/**
 * Solo se eliminan ejercicios propios (los del dataset se archivan: si no,
 * volverían con el próximo seed). Si está en alguna rutina, la FK lo impide.
 */
export async function eliminarEjercicio(id: string): Promise<ResultadoAccion> {
  const usuario = await requerirUsuario();
  if (!esquemaId.safeParse(id).success) return fallo("Ejercicio inválido.");

  const supabase = await crearClienteServidor();
  const { data: actual, error: errorLectura } = await supabase
    .from("ejercicios")
    .select("es_propio, imagen_inicio, imagen_fin")
    .eq("id", id)
    .maybeSingle();

  if (errorLectura) return fallo(mensajeErrorBD(errorLectura));
  if (!actual) return fallo(NO_ENCONTRADO);
  if (!actual.es_propio) {
    return fallo("Los ejercicios de la biblioteca no se eliminan: archivalo para ocultarlo.");
  }

  const { data, error } = await supabase.from("ejercicios").delete().eq("id", id).select("id");

  if (error) {
    if (error.code === "23503") {
      return fallo("Este ejercicio está en alguna rutina. Archivalo para ocultarlo sin tocar las rutinas.");
    }
    return fallo(mensajeErrorBD(error));
  }
  if (data.length === 0) return fallo(NO_ENCONTRADO);

  await borrarFotos(
    supabase,
    [actual.imagen_inicio, actual.imagen_fin].filter((path) => esDeUsuario(path, usuario.id)),
  );

  revalidatePath("/ejercicios");
  return exito();
}
