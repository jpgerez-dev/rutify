/** Utilidades de ejercicios compartidas entre servidor y cliente. */

import { urlPublicaStorage } from "@/lib/storage";
import { normalizar } from "@/lib/texto";

export const BUCKET_EJERCICIOS = "ejercicios";

export const POSICIONES_IMAGEN = ["inicio", "fin"] as const;
export type PosicionImagen = (typeof POSICIONES_IMAGEN)[number];

/** Nombre a mostrar: el español si existe, si no el original del dataset. */
export function nombreVisible(ejercicio: { nombre: string; nombre_es: string | null }): string {
  return ejercicio.nombre_es ?? ejercicio.nombre;
}

/**
 * Otros nombres con los que lo encuentra la búsqueda: primero los del
 * entrenador y después los de la biblioteca, sin repetir ni repetir el nombre.
 */
export function otrosNombres(ejercicio: {
  nombre: string;
  nombre_es: string | null;
  alias: string[];
  alias_base: string[];
}): string[] {
  const vistos = new Set([normalizar(ejercicio.nombre), normalizar(nombreVisible(ejercicio))]);
  const resultado: string[] = [];
  for (const alias of [...ejercicio.alias, ...ejercicio.alias_base]) {
    const clave = normalizar(alias);
    if (!clave || vistos.has(clave)) continue;
    vistos.add(clave);
    resultado.push(alias);
  }
  return resultado;
}

/** URL pública de una imagen guardada en el bucket (en la base se guarda el path). */
export function urlImagenEjercicio(path: string | null | undefined): string | null {
  return path ? urlPublicaStorage(BUCKET_EJERCICIOS, path) : null;
}

/**
 * Path de una foto propia: <uid>/<ejercicio_id>/<posicion>-<marca>.jpg.
 * El nombre cambia en cada subida para que el CDN y el navegador nunca sirvan
 * una versión vieja de la imagen.
 */
export function pathImagenPropia(usuarioId: string, ejercicioId: string, posicion: PosicionImagen) {
  return `${usuarioId}/${ejercicioId}/${posicion}-${Date.now()}.jpg`;
}

export function esPathImagenPropia(
  path: string,
  usuarioId: string,
  ejercicioId: string,
  posicion: PosicionImagen,
): boolean {
  const prefijo = `${usuarioId}/${ejercicioId}/${posicion}-`;
  return path.startsWith(prefijo) && /^\d{10,16}\.jpg$/.test(path.slice(prefijo.length));
}

/** true si el path está dentro de la carpeta del usuario (fotos que puede borrar). */
export function esDeUsuario(path: string | null, usuarioId: string): path is string {
  return path !== null && path.startsWith(`${usuarioId}/`);
}
