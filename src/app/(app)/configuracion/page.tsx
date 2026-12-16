import type { Metadata } from "next";

import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { requerirUsuario } from "@/lib/auth";
import { AjustesCuenta } from "@/modulos/configuracion/componentes/ajustes-cuenta";
import { FormularioConfiguracion } from "@/modulos/configuracion/componentes/formulario-configuracion";
import { obtenerConfiguracion } from "@/modulos/configuracion/consultas";

export const metadata: Metadata = { title: "Configuración" };

export default async function PaginaConfiguracion() {
  const [usuario, configuracion] = await Promise.all([requerirUsuario(), obtenerConfiguracion()]);

  return (
    <>
      <EncabezadoPagina
        titulo="Configuración"
        descripcion="Tus datos y tu logo para los PDF de las rutinas."
      />
      <FormularioConfiguracion usuarioId={usuario.id} configuracion={configuracion} />
      <AjustesCuenta email={usuario.email} />
    </>
  );
}
