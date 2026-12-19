import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { VolverA } from "@/components/layout/volver-a";
import { requerirUsuario } from "@/lib/auth";
import { FormularioEjercicio } from "@/modulos/ejercicios/componentes/formulario-ejercicio";

export const metadata: Metadata = { title: "Nuevo ejercicio" };

export default async function PaginaNuevoEjercicio() {
  const usuario = await requerirUsuario();

  return (
    <div className="mx-auto max-w-2xl">
      <VolverA href="/ejercicios">Ejercicios</VolverA>
      <EncabezadoPagina
        titulo="Nuevo ejercicio"
        descripcion="Solo el nombre es obligatorio: fotos, músculos y detalles los podés sumar después."
      />
      <FormularioEjercicio modo="crear" usuarioId={usuario.id} />
    </div>
  );
}
