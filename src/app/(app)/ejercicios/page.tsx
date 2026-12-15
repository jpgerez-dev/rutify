import { PlusIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { EncabezadoPagina } from "@/components/layout/encabezado-pagina";
import { Button } from "@/components/ui/button";
import { ListaEjercicios } from "@/modulos/ejercicios/componentes/lista-ejercicios";
import { listarEjercicios } from "@/modulos/ejercicios/consultas";

export const metadata: Metadata = { title: "Ejercicios" };

export default async function PaginaEjercicios() {
  const ejercicios = await listarEjercicios();

  return (
    <>
      <EncabezadoPagina
        titulo="Ejercicios"
        acciones={
          ejercicios.length > 0 && (
            <Button asChild>
              <Link href="/ejercicios/nuevo">
                <PlusIcon /> Nuevo
              </Link>
            </Button>
          )
        }
      />
      <ListaEjercicios ejercicios={ejercicios} />
    </>
  );
}
