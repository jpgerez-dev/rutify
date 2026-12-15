import {
  ETIQUETAS_EQUIPAMIENTO,
  ETIQUETAS_MUSCULO,
  EQUIPAMIENTOS,
  MUSCULOS,
  etiquetaEquipamiento,
  etiquetaMusculo,
  type Equipamiento,
  type Musculo,
} from "@/lib/etiquetas";
import { contienePalabras, normalizar, palabrasBusqueda } from "@/lib/texto";

import type { EjercicioResumen } from "./consultas";

export const VISTAS = ["todos", "favoritos", "propios", "archivados"] as const;
export type Vista = (typeof VISTAS)[number];

export const ETIQUETAS_VISTA: Record<Vista, string> = {
  todos: "Todos",
  favoritos: "Favoritos",
  propios: "Propios",
  archivados: "Archivados",
};

export type FiltrosEjercicios = {
  busqueda: string;
  musculo: Musculo | "";
  equipamiento: Equipamiento | "";
  vista: Vista;
};

export type EjercicioIndexado = { ejercicio: EjercicioResumen; texto: string };

/**
 * Precalcula el texto de búsqueda de cada ejercicio (una sola vez): nombre en
 * español, nombre original, músculos principales y equipamiento, sin tildes.
 * Así "pecho" o "polea" encuentran ejercicios aunque no lo digan en el nombre.
 */
export function indexarEjercicios(ejercicios: EjercicioResumen[]): EjercicioIndexado[] {
  return ejercicios.map((ejercicio) => ({
    ejercicio,
    texto: normalizar(
      [
        ejercicio.nombre_es,
        ejercicio.nombre,
        ...ejercicio.musculos_primarios.map(etiquetaMusculo),
        etiquetaEquipamiento(ejercicio.equipamiento),
      ]
        .filter(Boolean)
        .join(" "),
    ),
  }));
}

function cumpleVista(ejercicio: EjercicioResumen, vista: Vista): boolean {
  switch (vista) {
    case "todos":
      return !ejercicio.archivado;
    case "favoritos":
      return ejercicio.favorito && !ejercicio.archivado;
    case "propios":
      return ejercicio.es_propio && !ejercicio.archivado;
    case "archivados":
      return ejercicio.archivado;
  }
}

export function filtrarEjercicios(
  indexados: EjercicioIndexado[],
  filtros: FiltrosEjercicios,
): EjercicioResumen[] {
  const palabras = palabrasBusqueda(filtros.busqueda);
  const resultado: EjercicioResumen[] = [];
  for (const { ejercicio, texto } of indexados) {
    if (!cumpleVista(ejercicio, filtros.vista)) continue;
    if (filtros.musculo && !ejercicio.musculos_primarios.includes(filtros.musculo)) continue;
    if (filtros.equipamiento && ejercicio.equipamiento !== filtros.equipamiento) continue;
    if (palabras.length > 0 && !contienePalabras(texto, palabras)) continue;
    resultado.push(ejercicio);
  }
  return resultado;
}

export function contarPorVista(ejercicios: EjercicioResumen[]): Record<Vista, number> {
  const cantidades: Record<Vista, number> = { todos: 0, favoritos: 0, propios: 0, archivados: 0 };
  for (const ejercicio of ejercicios) {
    for (const vista of VISTAS) if (cumpleVista(ejercicio, vista)) cantidades[vista]++;
  }
  return cantidades;
}

/** Lee los filtros de la URL, ignorando valores desconocidos. */
export function filtrosDesdeParametros(params: Pick<URLSearchParams, "get">): FiltrosEjercicios {
  const musculo = params.get("musculo") ?? "";
  const equipamiento = params.get("equipo") ?? "";
  const vista = params.get("vista") ?? "";
  return {
    busqueda: params.get("q") ?? "",
    musculo: (MUSCULOS as readonly string[]).includes(musculo) ? (musculo as Musculo) : "",
    equipamiento: (EQUIPAMIENTOS as readonly string[]).includes(equipamiento)
      ? (equipamiento as Equipamiento)
      : "",
    vista: (VISTAS as readonly string[]).includes(vista) ? (vista as Vista) : "todos",
  };
}

/** Opciones para los <Select> de filtros. */
export const OPCIONES_MUSCULO = MUSCULOS.map((m) => ({ valor: m, etiqueta: ETIQUETAS_MUSCULO[m] }));
export const OPCIONES_EQUIPAMIENTO = EQUIPAMIENTOS.map((e) => ({
  valor: e,
  etiqueta: ETIQUETAS_EQUIPAMIENTO[e],
}));
