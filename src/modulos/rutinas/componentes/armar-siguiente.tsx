"use client";

import { CopyPlusIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

import { DialogoDuplicar, type RutinaADuplicar } from "./dialogo-duplicar";
import type { AlumnoOpcion } from "./selector-alumno";

/**
 * Arma la rutina que sigue a partir de la actual: la duplica para el mismo
 * alumno, empezando el día después de que termina.
 */
export function ArmarSiguiente({
  rutina,
  alumnos,
  fechaInicial,
  destacado = false,
}: {
  rutina: RutinaADuplicar;
  alumnos: AlumnoOpcion[];
  fechaInicial: string;
  destacado?: boolean;
}) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Button variant={destacado ? "default" : "outline"} onClick={() => setAbierto(true)}>
        <CopyPlusIcon /> Armar la siguiente
      </Button>
      <DialogoDuplicar
        modo="duplicar"
        titulo="Armar la siguiente"
        rutina={rutina}
        alumnos={alumnos}
        fechaInicial={fechaInicial}
        abierto={abierto}
        onCambiarAbierto={setAbierto}
      />
    </>
  );
}
