/** Utilidades de la configuración compartidas entre servidor y cliente. */

import { urlPublicaStorage } from "@/lib/storage";

export const BUCKET_MARCA = "marca";

/**
 * Path del logo: <uid>/logo-<marca>.<jpg|png> (PNG solo si tiene transparencia).
 * El nombre cambia en cada subida para que el CDN y el navegador nunca sirvan
 * una versión vieja.
 */
export function pathLogo(usuarioId: string, tipo: string): string {
  return `${usuarioId}/logo-${Date.now()}.${tipo === "image/png" ? "png" : "jpg"}`;
}

export function esPathLogo(path: string, usuarioId: string): boolean {
  const prefijo = `${usuarioId}/logo-`;
  return path.startsWith(prefijo) && /^\d{10,16}\.(jpg|png)$/.test(path.slice(prefijo.length));
}

export function urlLogo(path: string): string {
  return urlPublicaStorage(BUCKET_MARCA, path);
}
