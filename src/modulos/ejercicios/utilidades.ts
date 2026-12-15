/** Utilidades de ejercicios compartidas entre servidor y cliente. */

export const BUCKET_EJERCICIOS = "ejercicios";

export const POSICIONES_IMAGEN = ["inicio", "fin"] as const;
export type PosicionImagen = (typeof POSICIONES_IMAGEN)[number];

/** Nombre a mostrar: el español si existe, si no el original del dataset. */
export function nombreVisible(ejercicio: { nombre: string; nombre_es: string | null }): string {
  return ejercicio.nombre_es ?? ejercicio.nombre;
}

/** URL pública de una imagen guardada en el bucket (en la base se guarda el path). */
export function urlImagenEjercicio(path: string | null | undefined): string | null {
  if (!path) return null;
  const pathCodificado = path.split("/").map(encodeURIComponent).join("/");
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET_EJERCICIOS}/${pathCodificado}`;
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
