import { z } from "zod";

import { MENSAJE_TELEFONO_INVALIDO, esTelefonoValido } from "@/lib/telefono";
import { vacioANulo } from "@/lib/texto";
import type { TablesInsert } from "@/types/database";

import type { Configuracion } from "./consultas";

const textoOpcional = (max: number) =>
  z.string().trim().max(max, `Máximo ${max} caracteres.`);

/** "instagram.com/juan.entrena/", "@juan.entrena" o "juan.entrena" → "juan.entrena". */
export function usuarioInstagram(valor: string): string {
  return valor
    .trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/^@/, "");
}

/**
 * Datos del entrenador que salen en el PDF. Todos opcionales; los vacíos se
 * guardan como NULL con aFilaConfiguracion(). El logo va aparte (se sube a Storage).
 */
export const esquemaConfiguracion = z.object({
  nombre_entrenador: textoOpcional(120),
  telefono: textoOpcional(30).refine(
    (v) => v === "" || esTelefonoValido(v),
    MENSAJE_TELEFONO_INVALIDO,
  ),
  instagram: textoOpcional(60).refine(
    (v) => v === "" || /^[\w.]{1,30}$/.test(usuarioInstagram(v)),
    "Ingresá solo tu usuario: letras, números, puntos o guiones bajos.",
  ),
  email: textoOpcional(254).refine(
    (v) => v === "" || z.email().safeParse(v).success,
    "Ingresá un email válido.",
  ),
  texto_pie_pdf: textoOpcional(500),
});

export type DatosConfiguracion = z.infer<typeof esquemaConfiguracion>;

export const CAMPOS_CONFIGURACION = Object.keys(
  esquemaConfiguracion.shape,
) as (keyof DatosConfiguracion)[];

/** Fila de la base → valores del formulario. */
export function aValoresConfiguracion(
  config: Partial<Pick<Configuracion, keyof DatosConfiguracion>> | null,
): DatosConfiguracion {
  return {
    nombre_entrenador: config?.nombre_entrenador ?? "",
    telefono: config?.telefono ?? "",
    instagram: config?.instagram?.replace(/^@/, "") ?? "",
    email: config?.email ?? "",
    texto_pie_pdf: config?.texto_pie_pdf ?? "",
  };
}

/** Datos validados del form → columnas de la tabla (vacíos a NULL, Instagram sin @). */
export function aFilaConfiguracion(datos: DatosConfiguracion): TablesInsert<"configuracion"> {
  return {
    nombre_entrenador: vacioANulo(datos.nombre_entrenador),
    telefono: vacioANulo(datos.telefono),
    instagram: vacioANulo(usuarioInstagram(datos.instagram)),
    email: vacioANulo(datos.email)?.toLowerCase() ?? null,
    texto_pie_pdf: vacioANulo(datos.texto_pie_pdf),
  };
}

export const esquemaLogoPath = z.string().max(200).nullable();
