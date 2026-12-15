/**
 * Cambia un parámetro de la URL sin navegar ni recargar (Next sincroniza
 * `history.replaceState` con useSearchParams). Si el valor es el de por
 * defecto o está vacío, el parámetro se quita para dejar la URL limpia.
 */
export function actualizarParametroURL(clave: string, valor: string, valorPorDefecto = "") {
  const params = new URLSearchParams(window.location.search);
  if (valor === valorPorDefecto || valor === "") params.delete(clave);
  else params.set(clave, valor);
  const query = params.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}

/** Quita varios parámetros de una vez. */
export function quitarParametrosURL(claves: string[]) {
  const params = new URLSearchParams(window.location.search);
  for (const clave of claves) params.delete(clave);
  const query = params.toString();
  window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
}
