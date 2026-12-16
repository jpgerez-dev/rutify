import "server-only";

import { cache } from "react";

import { requerirUsuario } from "@/lib/auth";
import { crearClienteServidor } from "@/lib/supabase/server";
import type { Tables } from "@/types/database";

export type Configuracion = Tables<"configuracion">;

/** Datos del entrenador para el PDF (null si todavía no los cargó). */
export const obtenerConfiguracion = cache(async (): Promise<Configuracion | null> => {
  await requerirUsuario();
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("configuracion").select("*").maybeSingle();

  if (error) throw new Error(`No se pudo cargar la configuración: ${error.message}`);
  return data;
});
