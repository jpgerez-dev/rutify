/** Minúsculas y sin tildes/diéresis, para búsquedas ("Muñoz" → "munoz"). */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

/** Palabras de una búsqueda, normalizadas. */
export function palabrasBusqueda(busqueda: string): string[] {
  return normalizar(busqueda).split(/\s+/).filter(Boolean);
}

/**
 * true si todas las palabras aparecen en el texto. El texto ya tiene que venir
 * normalizado: sirve para listas grandes donde se normaliza una sola vez.
 */
export function contienePalabras(textoNormalizado: string, palabras: string[]): boolean {
  return palabras.every((palabra) => textoNormalizado.includes(palabra));
}

/** true si todas las palabras de la búsqueda aparecen en el texto (sin tildes). */
export function coincideBusqueda(texto: string, busqueda: string): boolean {
  const palabras = palabrasBusqueda(busqueda);
  if (palabras.length === 0) return true;
  return contienePalabras(normalizar(texto), palabras);
}

/** Iniciales para avatares ("Ana", "Pérez" → "AP"). */
export function iniciales(...partes: (string | null | undefined)[]): string {
  return partes
    .map((p) => p?.trim()?.[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

/** "" o solo espacios → null. Para guardar opcionales vacíos como NULL. */
export function vacioANulo(valor: string | null | undefined): string | null {
  const limpio = valor?.trim() ?? "";
  return limpio === "" ? null : limpio;
}
