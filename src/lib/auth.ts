import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { crearClienteServidor } from "@/lib/supabase/server";

export type UsuarioActual = {
  id: string;
  email: string | null;
};

/**
 * Data Access Layer: valida el JWT (getClaims) y devuelve el usuario, o null
 * si no hay sesión válida. Se memoiza por request.
 */
export const obtenerUsuario = cache(async (): Promise<UsuarioActual | null> => {
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.getClaims();

  const claims = data?.claims;
  if (error || !claims?.sub) return null;

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
  };
});

/**
 * Como obtenerUsuario(), pero si no hay sesión redirige a /login.
 * Usar en todo Server Component o Server Action que toque datos. En Route
 * Handlers usar obtenerUsuario() y responder 401.
 */
export async function requerirUsuario(): Promise<UsuarioActual> {
  const usuario = await obtenerUsuario();
  if (!usuario) redirect("/login");
  return usuario;
}
