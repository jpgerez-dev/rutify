import { obtenerUsuario } from "@/lib/auth";
import { listarEjercicios } from "@/modulos/ejercicios/consultas";

/**
 * Biblioteca completa para el selector del constructor de rutinas. Se pide una
 * vez desde el navegador: si viajara en las props de la página, se reenviaría
 * en cada operación del constructor.
 */
export async function GET() {
  if (!(await obtenerUsuario())) {
    return Response.json({ error: "Sesión vencida." }, { status: 401 });
  }

  try {
    const ejercicios = await listarEjercicios();
    return Response.json(ejercicios.filter((e) => !e.archivado), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch {
    return Response.json({ error: "No se pudieron cargar los ejercicios." }, { status: 500 });
  }
}
