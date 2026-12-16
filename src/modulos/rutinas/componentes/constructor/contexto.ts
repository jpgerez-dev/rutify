"use client";

import { createContext, useContext } from "react";

import type { ResultadoAccion } from "@/lib/acciones";

import type { DiaDeRutina, EjercicioDeDia } from "../../consultas";
import type { Parametros } from "../../esquemas";

/** Cambios que se muestran al instante, antes de que responda el servidor. */
export type Operacion =
  | { tipo: "agregarEjercicio"; diaId: string; item: EjercicioDeDia }
  | { tipo: "ordenarEjercicios"; diaId: string; ids: string[] }
  | { tipo: "quitarEjercicio"; id: string }
  | { tipo: "parametros"; id: string; parametros: Parametros }
  | { tipo: "ordenarDias"; ids: string[] }
  | { tipo: "quitarDia"; diaId: string }
  | { tipo: "editarDia"; diaId: string; nombre: string; indicaciones: string | null };

/**
 * Un ejercicio recién agregado vive con un id provisorio hasta que responde el
 * servidor: mientras tanto no se puede editar ni arrastrar.
 */
const PREFIJO_PROVISORIO = "provisorio-";
let contadorProvisorio = 0;
export const idProvisorio = () => `${PREFIJO_PROVISORIO}${++contadorProvisorio}`;
export const esProvisorio = (id: string) => id.startsWith(PREFIJO_PROVISORIO);

function ordenarPorIds<T extends { id: string }>(items: T[], ids: string[]): T[] {
  const porId = new Map(items.map((item) => [item.id, item]));
  const ordenados = ids.map((id) => porId.get(id)).filter((item): item is T => item !== undefined);
  // Lo que no vino en `ids` (no debería pasar) queda al final en vez de perderse.
  return [...ordenados, ...items.filter((item) => !ids.includes(item.id))];
}

export function aplicarOperacion(dias: DiaDeRutina[], op: Operacion): DiaDeRutina[] {
  switch (op.tipo) {
    case "agregarEjercicio":
      return dias.map((d) =>
        d.id === op.diaId ? { ...d, ejercicios: [...d.ejercicios, op.item] } : d,
      );
    case "ordenarEjercicios":
      return dias.map((d) =>
        d.id === op.diaId ? { ...d, ejercicios: ordenarPorIds(d.ejercicios, op.ids) } : d,
      );
    case "quitarEjercicio":
      return dias.map((d) => ({ ...d, ejercicios: d.ejercicios.filter((e) => e.id !== op.id) }));
    case "parametros":
      return dias.map((d) => ({
        ...d,
        ejercicios: d.ejercicios.map((e) => (e.id === op.id ? { ...e, ...op.parametros } : e)),
      }));
    case "ordenarDias":
      return ordenarPorIds(dias, op.ids);
    case "quitarDia":
      return dias.filter((d) => d.id !== op.diaId);
    case "editarDia":
      return dias.map((d) =>
        d.id === op.diaId ? { ...d, nombre: op.nombre, indicaciones: op.indicaciones } : d,
      );
  }
}

export type ContextoConstructor = {
  rutinaId: string;
  dias: DiaDeRutina[];
  /** Aplica `op` en pantalla y ejecuta la acción; si falla, se revierte y avisa. */
  ejecutar: (op: Operacion, accion: () => Promise<ResultadoAccion>) => void;
  abrirSelector: (diaId: string) => void;
  abrirEditor: (ejercicioDeDiaId: string) => void;
  abrirDialogoDia: (diaId: string) => void;
};

export const Contexto = createContext<ContextoConstructor | null>(null);

export function useConstructor(): ContextoConstructor {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("useConstructor fuera de <ConstructorRutina>");
  return contexto;
}
