import { normalizar } from "@/lib/texto";

/**
 * Búsqueda con relevancia para la biblioteca de ejercicios (se usa en el cliente,
 * en cada tecla). Cada palabra buscada tiene que coincidir con alguna palabra del
 * ejercicio, en cualquier orden, de la mejor a la peor forma:
 *   exacta → singular/plural → prefijo (mientras se escribe) → sinónimo del
 *   gimnasio → parecida (errores de tipeo) → parte de una palabra.
 *
 * Niveles de relevancia (se ordena por nivel; dentro de cada uno, favoritos,
 * puntaje y alfabético):
 *   1. un nombre o alias empieza con lo buscado (o es exactamente eso);
 *   2. todas las palabras están en un mismo nombre o alias;
 *   3. el resto: palabras parecidas o repartidas entre nombres, músculos y equipo.
 * Así una coincidencia exacta nunca queda debajo de un favorito que coincide de casualidad.
 */

/** Palabras que no ayudan a buscar ("press de banca" = "press banca"). */
const PALABRAS_VACIAS = new Set([
  "a", "al", "con", "de", "del", "e", "el", "en", "la", "las", "lo", "los", "o", "para",
  "por", "sin", "sobre", "u", "un", "una", "y",
  "and", "in", "of", "on", "the", "to", "with",
]);

/** Palabras que en el gimnasio significan lo mismo (en singular). */
const SINONIMOS: readonly (readonly string[])[] = [
  ["gemelo", "pantorrilla", "talon", "soleo", "calf"],
  ["isquio", "isquiotibial", "femoral", "hamstring"],
  ["estocada", "zancada", "lunge"],
  ["vuelo", "elevacion", "raise"],
  ["polea", "cable"],
  ["smith", "multipower"],
  ["mancuerna", "dumbbell"],
  ["barra", "barbell"],
  ["banca", "banco", "bench"],
  ["sentadilla", "squat"],
  ["remo", "row"],
  ["abdominal", "abdomen", "abs", "crunch"],
  ["dorsal", "lat"],
  ["gluteo", "glute"],
  ["cuadricep", "quad"],
  ["dominada", "pullup"],
  ["flexion", "pushup", "lagartija"],
  ["fondo", "dip"],
  ["jalon", "pulldown"],
  ["apertura", "fly", "flye"],
  ["encogimiento", "shrug"],
];

const CALIDAD = {
  exacta: 4,
  plural: 3.5,
  prefijo: 3,
  sinonimo: 2.5,
  parecida: 2,
  prefijoParecido: 1.5,
  parte: 1,
} as const;

/**
 * Desde esta calidad una palabra cuenta para los niveles 1 y 2. Los sinónimos
 * quedan afuera: "isquios" no tiene que poner "Hamstring stretch" arriba de lo
 * que el entrenador nombra así (los alias de la biblioteca ya cubren esos casos).
 */
const CALIDAD_FIRME = CALIDAD.prefijo;
/** Los músculos y el equipamiento pesan la mitad que los nombres. */
const PESO_SECUNDARIO = 0.5;

/** Lo que se busca de cada elemento: nombres (incluye alias) y datos secundarios. */
export type CamposBusqueda = { nombres: (string | null | undefined)[]; secundarios: (string | null | undefined)[] };

type Palabra = { texto: string; formas: string[]; base: string };
export type EntradaBusqueda<T> = { elemento: T; nombres: string[][]; secundarias: string[] };

export type IndiceBusqueda<T> = {
  entradas: EntradaBusqueda<T>[];
  vocabulario: Palabra[];
  /** Calidades por palabra buscada: al escribir "sentadilla bul…" no se recalcula "sentadilla". */
  memoria: Map<string, Map<string, number>>;
};

export type Coincidencia = { nivel: 1 | 2 | 3; puntaje: number };

/** Texto → palabras normalizadas (sin tildes, sin signos). */
function palabras(texto: string): string[] {
  return normalizar(texto).split(/[^a-z0-9]+/).filter(Boolean);
}

/** Palabras con contenido; si todas son vacías ("de"), se quedan. */
function palabrasUtiles(texto: string): string[] {
  const todas = palabras(texto);
  const utiles = todas.filter((p) => !PALABRAS_VACIAS.has(p));
  return utiles.length > 0 ? utiles : todas;
}

/** La palabra y sus singulares posibles: "aductores" → aductores, aductore, aductor. */
function formas(palabra: string): string[] {
  const resultado = [palabra];
  if (palabra.length >= 4 && palabra.endsWith("s")) {
    resultado.push(palabra.slice(0, -1));
    if (palabra.endsWith("es")) resultado.push(palabra.slice(0, -2));
  }
  return resultado;
}

const SINONIMOS_POR_PALABRA = new Map<string, readonly string[]>(
  SINONIMOS.flatMap((grupo) => grupo.map((palabra) => [palabra, grupo] as const)),
);

/**
 * Distancia de Damerau-Levenshtein (letras de más, de menos, cambiadas o
 * invertidas). Corta apenas supera el máximo: solo importa si es chica.
 */
function distancia(a: string, b: string, maximo: number): number {
  if (Math.abs(a.length - b.length) > maximo) return maximo + 1;
  let previaPrevia: number[] = [];
  let previa = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const actual = [i];
    let minimoFila = i;
    for (let j = 1; j <= b.length; j++) {
      const costo = a[i - 1] === b[j - 1] ? 0 : 1;
      let valor = Math.min(previa[j]! + 1, actual[j - 1]! + 1, previa[j - 1]! + costo);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        valor = Math.min(valor, previaPrevia[j - 2]! + 1);
      }
      actual[j] = valor;
      minimoFila = Math.min(minimoFila, valor);
    }
    if (minimoFila > maximo) return maximo + 1;
    previaPrevia = previa;
    previa = actual;
  }
  return previa[b.length]!;
}

/** Se arma una vez por lista de elementos (no en cada tecla). */
export function crearIndice<T>(elementos: T[], campos: (elemento: T) => CamposBusqueda): IndiceBusqueda<T> {
  const vocabulario = new Map<string, Palabra>();
  const registrar = (lista: string[]) => {
    for (const texto of lista) {
      if (vocabulario.has(texto)) continue;
      const formasPalabra = formas(texto);
      vocabulario.set(texto, { texto, formas: formasPalabra, base: formasPalabra.at(-1)! });
    }
    return lista;
  };

  const entradas = elementos.map((elemento): EntradaBusqueda<T> => {
    const { nombres, secundarios } = campos(elemento);
    return {
      elemento,
      nombres: nombres
        .filter((n): n is string => Boolean(n?.trim()))
        .map((n) => registrar(palabrasUtiles(n)))
        .filter((n) => n.length > 0),
      secundarias: registrar(
        secundarios.filter((s): s is string => Boolean(s)).flatMap((s) => palabrasUtiles(s)),
      ),
    };
  });

  return { entradas, vocabulario: [...vocabulario.values()], memoria: new Map() };
}

/** Qué tan bien coincide una palabra buscada con cada palabra del vocabulario (solo las que coinciden). */
function calidadesDe(buscada: string, vocabulario: Palabra[]): Map<string, number> {
  const formasBuscada = formas(buscada);
  const base = formasBuscada.at(-1)!;
  const sinonimos = new Set(
    formasBuscada.flatMap((f) => SINONIMOS_POR_PALABRA.get(f) ?? []).filter((s) => !formasBuscada.includes(s)),
  );
  // Errores de tipeo tolerados según el largo: ninguno hasta 3 letras, 1 hasta 6, 2 desde 7.
  const tolerar = (largo: number) => (largo >= 7 ? 2 : largo >= 4 ? 1 : 0);
  const toleranciaBase = tolerar(base.length);
  const tolerancia = tolerar(buscada.length);

  const calidades = new Map<string, number>();
  for (const palabra of vocabulario) {
    const { texto } = palabra;
    let calidad = 0;
    if (texto === buscada) calidad = CALIDAD.exacta;
    else if (formasBuscada.some((f) => palabra.formas.includes(f))) calidad = CALIDAD.plural;
    else if (texto.startsWith(buscada)) calidad = CALIDAD.prefijo;
    else if (sinonimos.size > 0 && palabra.formas.some((f) => sinonimos.has(f))) calidad = CALIDAD.sinonimo;
    else if (toleranciaBase > 0 && distancia(base, palabra.base, toleranciaBase) <= toleranciaBase) {
      calidad = CALIDAD.parecida;
    } else if (
      buscada.length >= 5 &&
      texto.length > buscada.length &&
      distancia(buscada, texto.slice(0, buscada.length), tolerancia) <= tolerancia
    ) {
      calidad = CALIDAD.prefijoParecido;
    } else if (buscada.length >= 3 && texto.includes(buscada)) calidad = CALIDAD.parte;
    if (calidad > 0) calidades.set(texto, calidad);
  }
  return calidades;
}

function calidadesConMemoria<T>(indice: IndiceBusqueda<T>, buscada: string): Map<string, number> {
  let calidades = indice.memoria.get(buscada);
  if (!calidades) {
    calidades = calidadesDe(buscada, indice.vocabulario);
    if (indice.memoria.size >= 60) indice.memoria.clear();
    indice.memoria.set(buscada, calidades);
  }
  return calidades;
}

export type Consulta = { palabras: string[]; calidades: Map<string, number>[] };

/** null si la búsqueda está vacía. */
export function prepararConsulta<T>(indice: IndiceBusqueda<T>, busqueda: string): Consulta | null {
  const buscadas = palabrasUtiles(busqueda);
  if (buscadas.length === 0) return null;
  return { palabras: buscadas, calidades: buscadas.map((p) => calidadesConMemoria(indice, p)) };
}

/**
 * Calidad de cada palabra buscada dentro de un nombre, sin usar dos veces la
 * misma palabra del nombre ("peck deck" no puede apoyarse dos veces en "neck").
 * null si alguna no coincide.
 */
function calidadesEnNombre(consulta: Consulta, nombre: string[]): number[] | null {
  const usadas = new Set<number>();
  const resultado: number[] = [];
  for (const calidades of consulta.calidades) {
    let mejor = 0;
    let elegida = -1;
    for (let j = 0; j < nombre.length; j++) {
      const calidad = usadas.has(j) ? 0 : (calidades.get(nombre[j]!) ?? 0);
      if (calidad > mejor) {
        mejor = calidad;
        elegida = j;
      }
    }
    if (elegida < 0) return null;
    usadas.add(elegida);
    resultado.push(mejor);
  }
  return resultado;
}

function esMejor(candidata: Coincidencia, actual: Coincidencia | null): boolean {
  if (!actual) return true;
  return candidata.nivel < actual.nivel || (candidata.nivel === actual.nivel && candidata.puntaje > actual.puntaje);
}

/** null si alguna palabra buscada no coincide con nada del elemento. */
export function evaluar<T>(entrada: EntradaBusqueda<T>, consulta: Consulta): Coincidencia | null {
  const cantidad = consulta.palabras.length;
  let mejor: Coincidencia | null = null;

  // Niveles 1 y 2 (y 3 con palabras parecidas): todo lo buscado dentro de un mismo nombre.
  for (const nombre of entrada.nombres) {
    const calidades = calidadesEnNombre(consulta, nombre);
    if (!calidades) continue;
    const suma = calidades.reduce((total, calidad) => total + calidad, 0);
    const firmes = calidades.every((calidad) => calidad >= CALIDAD_FIRME);

    // Suma: el nombre empieza con lo buscado y, más todavía, si es exactamente eso.
    // Las palabras de más restan un poco: primero los nombres más cortos.
    const sobrantes = Math.max(0, nombre.length - cantidad);
    const alPrincipio = (minima: number) =>
      nombre.length >= cantidad &&
      consulta.calidades.every((calidades, i) => (calidades.get(nombre[i]!) ?? 0) >= minima);
    const empiezaIgual = alPrincipio(Number.MIN_VALUE);
    const puntaje = empiezaIgual
      ? suma + 1.5 + (sobrantes === 0 ? 2 : 0) - 0.25 * sobrantes
      : suma - 0.1 * sobrantes;
    const nivel = !firmes ? 3 : alPrincipio(CALIDAD_FIRME) ? 1 : 2;
    // En el nivel 3, todo en un mismo nombre gana sobre palabras repartidas.
    const candidata: Coincidencia = { nivel, puntaje: nivel === 3 ? puntaje + 1 : puntaje };
    if (esMejor(candidata, mejor)) mejor = candidata;
  }
  if (mejor) return mejor;

  // Nivel 3: cada palabra en algún lado (otro nombre, músculos o equipamiento),
  // también sin repetir palabras.
  const usadas = new Set<string>();
  let suma = 0;
  const listas: [string[], number][] = [
    ...entrada.nombres.map((nombre): [string[], number] => [nombre, 1]),
    [entrada.secundarias, PESO_SECUNDARIO],
  ];
  for (const calidades of consulta.calidades) {
    let elegida = "";
    let mejorCalidad = 0;
    for (const [lista, peso] of listas) {
      for (const texto of lista) {
        const calidad = usadas.has(texto) ? 0 : (calidades.get(texto) ?? 0) * peso;
        if (calidad > mejorCalidad) {
          mejorCalidad = calidad;
          elegida = texto;
        }
      }
    }
    if (mejorCalidad === 0) return null;
    usadas.add(elegida);
    suma += mejorCalidad;
  }
  return { nivel: 3, puntaje: suma };
}
