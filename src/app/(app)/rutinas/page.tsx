import { PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { Button } from "@/components/ui/button";
import { ListaRutinas } from "@/modulos/rutinas/componentes/lista-rutinas";
import { listarRutinas } from "@/modulos/rutinas/consultas";

export const metadata: Metadata = { title: "Rutinas" };

export default async function PaginaRutinas() {
  const rutinas = await listarRutinas();

  return (
    <>
      <EncabezadoPagina
        titulo="Rutinas"
        acciones={
          rutinas.length > 0 && (
            <Button asChild>
              <Link href="/rutinas/nueva">
                <PlusIcon /> Nueva
              </Link>
            </Button>
          )
        }
      />
      <ListaRutinas rutinas={rutinas} />
    </>
  );
}
