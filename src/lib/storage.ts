/** URL pública de un archivo de un bucket público (en la base se guarda el path). */
export function urlPublicaStorage(bucket: string, path: string): string {
  const pathCodificado = path.split("/").map(encodeURIComponent).join("/");
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${pathCodificado}`;
}

/** Lo que trae un error de supabase-js Storage (StorageApiError / StorageUnknownError). */
type ErrorStorage = { message?: unknown; status?: unknown; statusCode?: unknown; code?: unknown };

/**
 * Mensaje para el usuario cuando falla una subida a Storage, con un código corto
 * al final para poder diagnosticar a distancia ("(código 403)").
 * `que`: lo que se estaba subiendo, p. ej. "la foto" o "el logo".
 */
export function mensajeErrorSubida(error: unknown, que: string): string {
  const e: ErrorStorage = typeof error === "object" && error !== null ? error : {};
  const mensaje = typeof e.message === "string" ? e.message : "";
  // statusCode viene en el cuerpo (p. ej. RLS: HTTP 400 con statusCode "403"); status es el HTTP.
  const estado = Number(e.statusCode) || Number(e.status) || 0;
  const codigo = typeof e.code === "string" && e.code ? e.code : estado ? String(estado) : null;
  const sufijo = codigo ? ` (código ${codigo})` : "";

  if (!estado) {
    return `No se pudo subir ${que}: revisá tu conexión y probá de nuevo.${sufijo}`;
  }
  if (estado === 401 || e.code === "InvalidJWT" || /jwt/i.test(mensaje)) {
    return `Tu sesión venció: volvé a iniciar sesión y subí ${que} de nuevo.${sufijo}`;
  }
  if (estado === 403 || e.code === "AccessDenied" || /row-level security/i.test(mensaje)) {
    return `No tenés permiso para subir ${que}. Cerrá sesión, volvé a entrar y probá de nuevo.${sufijo}`;
  }
  if (estado === 413 || e.code === "EntityTooLarge") {
    return `${capitalizar(que)} pesa demasiado: probá con una imagen más liviana.${sufijo}`;
  }
  if (estado === 415 || e.code === "InvalidMimeType") {
    return `El formato de ${que} no es válido: usá JPG o PNG.${sufijo}`;
  }
  if (estado >= 500) {
    return `El servidor de imágenes no respondió. Probá de nuevo en un rato.${sufijo}`;
  }
  return `No se pudo subir ${que}. Probá de nuevo.${sufijo}`;
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
