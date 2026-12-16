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
  aFilaConfiguracion,
  esquemaConfiguracion,
  esquemaLogoPath,
  type DatosConfiguracion,
} from "./esquemas";
import { BUCKET_MARCA, esPathLogo } from "./utilidades";

/**
 * Guarda los datos del entrenador (crea la fila la primera vez). El logo nuevo
 * ya viene subido desde el navegador: acá solo se acepta si es de su carpeta, y
 * el anterior se borra de Storage.
 */
export async function guardarConfiguracion(
  datos: DatosConfiguracion,
  logoPath: string | null,
): Promise<ResultadoAccion> {
  const usuario = await requerirUsuario();
  const validacion = esquemaConfiguracion.safeParse(datos);
  if (!validacion.success) return falloValidacion(validacion.error);
  const logo = esquemaLogoPath.safeParse(logoPath);
  if (!logo.success) return fallo("El logo no es válido. Volvé a elegirlo.");

  const supabase = await crearClienteServidor();
  const { data: actual, error: errorLectura } = await supabase
    .from("configuracion")
    .select("logo_path")
    .maybeSingle();
  if (errorLectura) return fallo(mensajeErrorBD(errorLectura));

  const logoAnterior = actual?.logo_path ?? null;
  if (logo.data !== null && logo.data !== logoAnterior && !esPathLogo(logo.data, usuario.id)) {
    return fallo("El logo no es válido. Volvé a elegirlo.");
  }

  const { error } = await supabase
    .from("configuracion")
    .upsert(
      { ...aFilaConfiguracion(validacion.data), logo_path: logo.data },
      { onConflict: "entrenador_id" },
    );
  if (error) return fallo(mensajeErrorBD(error));

  if (logoAnterior && logoAnterior !== logo.data && logoAnterior.startsWith(`${usuario.id}/`)) {
    // Si falla no pasa nada grave: queda un archivo huérfano.
    const { error: errorBorrado } = await supabase.storage.from(BUCKET_MARCA).remove([logoAnterior]);
    if (errorBorrado) console.error("No se pudo borrar el logo anterior:", errorBorrado.message);
  }

  revalidatePath("/configuracion");
  // El PDF de cada rutina se arma con estos datos.
  revalidatePath("/rutinas/[id]", "page");
  return exito();
}
