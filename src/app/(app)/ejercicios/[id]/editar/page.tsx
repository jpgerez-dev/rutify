import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { VolverA } from "@/components/layout/volver-a";
import { requerirUsuario } from "@/lib/auth";
import { FormularioEjercicio } from "@/modulos/ejercicios/componentes/formulario-ejercicio";
import { obtenerEjercicio } from "@/modulos/ejercicios/consultas";
import { aValoresFormulario } from "@/modulos/ejercicios/esquemas";
import { nombreVisible } from "@/modulos/ejercicios/utilidades";

export const metadata: Metadata = { title: "Editar ejercicio" };

export default async function PaginaEditarEjercicio(props: PageProps<"/ejercicios/[id]/editar">) {
  const { id } = await props.params;
  const usuario = await requerirUsuario();
  const ejercicio = await obtenerEjercicio(id);
  if (!ejercicio) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <VolverA href={`/ejercicios/${id}`}>{nombreVisible(ejercicio)}</VolverA>
      <EncabezadoPagina
        titulo="Editar ejercicio"
        descripcion={
          ejercicio.es_propio
            ? undefined
            : "Los cambios son solo para tu biblioteca y se ven en las rutinas que lo usan."
        }
      />
      <FormularioEjercicio
        modo="editar"
        usuarioId={usuario.id}
        ejercicioId={id}
        valoresIniciales={aValoresFormulario(ejercicio)}
        imagenesIniciales={{ imagen_inicio: ejercicio.imagen_inicio, imagen_fin: ejercicio.imagen_fin }}
        original={
          ejercicio.es_propio
            ? null
            : { nombre: ejercicio.nombre, instrucciones: ejercicio.instrucciones }
        }
        aliasBase={ejercicio.alias_base}
      />
    </div>
  );
}
