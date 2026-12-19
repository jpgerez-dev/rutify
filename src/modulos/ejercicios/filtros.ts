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
import { crearIndice, evaluar, prepararConsulta, type Coincidencia, type IndiceBusqueda } from "./busqueda";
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

export type IndiceEjercicios = IndiceBusqueda<EjercicioResumen>;

/**
 * Índice de búsqueda (se arma una sola vez por lista, ver `busqueda.ts`): nombre
 * en español, nombre original, otros nombres (los del entrenador y los de la
 * biblioteca) y, con menos peso, músculos principales y equipamiento. Así
 * "pecho" o "polea" encuentran ejercicios aunque no lo digan en el nombre.
 */
export function indexarEjercicios(ejercicios: EjercicioResumen[]): IndiceEjercicios {
  return crearIndice(ejercicios, (ejercicio) => ({
    nombres: [ejercicio.nombre_es, ejercicio.nombre, ...ejercicio.alias, ...ejercicio.alias_base],
    secundarios: [
      ...ejercicio.musculos_primarios.map(etiquetaMusculo),
      etiquetaEquipamiento(ejercicio.equipamiento),
    ],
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

/**
 * Aplica los filtros. Sin búsqueda respeta el orden de la lista; con búsqueda
 * ordena por relevancia: nivel, favoritos primero dentro de cada nivel, puntaje
 * y, a igual puntaje, el orden de la lista (alfabético).
 */
export function filtrarEjercicios(indice: IndiceEjercicios, filtros: FiltrosEjercicios): EjercicioResumen[] {
  const consulta = prepararConsulta(indice, filtros.busqueda);
  const encontrados: { ejercicio: EjercicioResumen; coincidencia: Coincidencia; orden: number }[] = [];
  indice.entradas.forEach((entrada, orden) => {
    const ejercicio = entrada.elemento;
    if (!cumpleVista(ejercicio, filtros.vista)) return;
    if (filtros.musculo && !ejercicio.musculos_primarios.includes(filtros.musculo)) return;
    if (filtros.equipamiento && ejercicio.equipamiento !== filtros.equipamiento) return;
    const coincidencia = consulta ? evaluar(entrada, consulta) : { nivel: 1 as const, puntaje: 0 };
    if (coincidencia) encontrados.push({ ejercicio, coincidencia, orden });
  });
  if (!consulta) return encontrados.map((e) => e.ejercicio);

  encontrados.sort(
    (a, b) =>
      a.coincidencia.nivel - b.coincidencia.nivel ||
      Number(b.ejercicio.favorito) - Number(a.ejercicio.favorito) ||
      b.coincidencia.puntaje - a.coincidencia.puntaje ||
      a.orden - b.orden,
  );
  return encontrados.map((e) => e.ejercicio);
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
