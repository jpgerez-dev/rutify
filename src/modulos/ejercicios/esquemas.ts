import { z } from "zod";

import {
  CATEGORIAS,
  EQUIPAMIENTOS,
  MECANICAS,
  MUSCULOS,
  NIVELES_EJERCICIO,
  type Categoria,
  type Equipamiento,
  type Mecanica,
  type Musculo,
  type NivelEjercicio,
} from "@/lib/etiquetas";
import { normalizar, vacioANulo } from "@/lib/texto";
import type { Tables, TablesUpdate } from "@/types/database";

export const esquemaId = z.uuid("Identificador inválido.");

const opcional = <T extends readonly [string, ...string[]]>(valores: T) =>
  z.union([z.enum(valores), z.literal("")]);

/** Otros nombres de un ejercicio (la base admite hasta 20). */
export const MAXIMO_ALIAS = 20;
export const LARGO_ALIAS = 60;

/**
 * Texto del formulario → otros nombres: separados por coma (o renglón), sin
 * espacios de más ni repetidos ("Hip thrust, hip  thrust" → ["Hip thrust"]).
 */
export function textoAAlias(texto: string): string[] {
  const vistos = new Set<string>();
  const alias: string[] = [];
  for (const parte of texto.split(/[,;\n]/)) {
    const limpio = parte.trim().replace(/\s+/g, " ");
    const clave = normalizar(limpio);
    if (!limpio || vistos.has(clave)) continue;
    vistos.add(clave);
    alias.push(limpio);
  }
  return alias;
}

/**
 * Esquema del formulario de ejercicio (crear y editar). Las fotos van aparte
 * (ver esquemaImagenesEjercicio) porque se suben a Storage desde el navegador.
 * Solo el nombre es obligatorio: músculos, fotos y detalles se completan cuando se quiera.
 */
export const esquemaEjercicio = z
  .object({
    nombre: z.string().trim().min(1, "Ingresá el nombre.").max(150, "Máximo 150 caracteres."),
    alias: z
      .string()
      .max(2000, "Es demasiado largo.")
      .refine((texto) => textoAAlias(texto).length <= MAXIMO_ALIAS, `Hasta ${MAXIMO_ALIAS} nombres.`)
      .refine(
        (texto) => textoAAlias(texto).every((alias) => alias.length <= LARGO_ALIAS),
        `Cada nombre puede tener hasta ${LARGO_ALIAS} caracteres.`,
      ),
    musculos_primarios: z.array(z.enum(MUSCULOS)).max(MUSCULOS.length),
    musculos_secundarios: z.array(z.enum(MUSCULOS)).max(MUSCULOS.length),
    equipamiento: opcional(EQUIPAMIENTOS),
    categoria: opcional(CATEGORIAS),
    nivel: opcional(NIVELES_EJERCICIO),
    mecanica: opcional(MECANICAS),
    instrucciones: z.string().max(5000, "Máximo 5000 caracteres."),
  })
  .refine((d) => !d.musculos_secundarios.some((m) => d.musculos_primarios.includes(m)), {
    path: ["musculos_secundarios"],
    message: "Un músculo no puede ser principal y secundario a la vez.",
  });

export type DatosEjercicio = z.infer<typeof esquemaEjercicio>;

export const VALORES_INICIALES_EJERCICIO: DatosEjercicio = {
  nombre: "",
  alias: "",
  musculos_primarios: [],
  musculos_secundarios: [],
  equipamiento: "",
  categoria: "strength",
  nivel: "",
  mecanica: "",
  instrucciones: "",
};

/** Paths de Storage de las fotos (null = sin foto). */
export const esquemaImagenesEjercicio = z.object({
  imagen_inicio: z.string().max(300).nullable(),
  imagen_fin: z.string().max(300).nullable(),
});
export type ImagenesEjercicio = z.infer<typeof esquemaImagenesEjercicio>;

/** Texto del formulario (un paso por renglón) → pasos, sin numeración manual. */
export function textoAInstrucciones(texto: string): string[] {
  return texto
    .split(/\r?\n/)
    .map((linea) => linea.trim().replace(/^\d{1,2}\s*[.)-]\s*/, "").trim())
    .filter(Boolean);
}

/**
 * Datos validados → columnas. En los ejercicios del dataset se conserva el
 * nombre original (en inglés) y se edita solo el nombre en español.
 */
export function aFilaEjercicio(datos: DatosEjercicio, esPropio: boolean): TablesUpdate<"ejercicios"> {
  const nombre = datos.nombre.trim();
  const instrucciones = textoAInstrucciones(datos.instrucciones);
  return {
    ...(esPropio ? { nombre } : {}),
    nombre_es: nombre,
    alias: textoAAlias(datos.alias),
    musculos_primarios: datos.musculos_primarios,
    musculos_secundarios: datos.musculos_secundarios,
    equipamiento: vacioANulo(datos.equipamiento),
    categoria: vacioANulo(datos.categoria),
    nivel: vacioANulo(datos.nivel),
    mecanica: vacioANulo(datos.mecanica),
    instrucciones_es: instrucciones.length > 0 ? instrucciones : null,
  };
}

function enLista<T extends string>(lista: readonly T[], valor: string | null): T | "" {
  return valor !== null && (lista as readonly string[]).includes(valor) ? (valor as T) : "";
}

/** Fila de la base → valores del formulario (descarta claves desconocidas). */
export function aValoresFormulario(fila: Tables<"ejercicios">): DatosEjercicio {
  const musculos = (lista: string[]) =>
    lista.filter((m): m is Musculo => (MUSCULOS as readonly string[]).includes(m));
  const primarios = musculos(fila.musculos_primarios);
  return {
    nombre: fila.nombre_es ?? fila.nombre,
    alias: fila.alias.join(", "),
    musculos_primarios: primarios,
    musculos_secundarios: musculos(fila.musculos_secundarios).filter((m) => !primarios.includes(m)),
    equipamiento: enLista<Equipamiento>(EQUIPAMIENTOS, fila.equipamiento),
    categoria: enLista<Categoria>(CATEGORIAS, fila.categoria),
    nivel: enLista<NivelEjercicio>(NIVELES_EJERCICIO, fila.nivel),
    mecanica: enLista<Mecanica>(MECANICAS, fila.mecanica),
    instrucciones: (fila.instrucciones_es ?? []).join("\n"),
  };
}
