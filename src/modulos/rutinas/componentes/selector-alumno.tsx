"use client";

import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/** Valor del Select para "sin alumno" (Radix no admite value=""). */
const PLANTILLA = "plantilla";

export type AlumnoOpcion = { id: string; nombre: string; apellido: string; activo: boolean };

/**
 * Elige el alumno de una rutina, o ninguno (plantilla). `valor` vacío = plantilla,
 * o "sin elegir" si `permitirPlantilla` es false. Los inactivos van al final.
 */
export function SelectorAlumno({
  id,
  valor,
  onCambiar,
  alumnos,
  etiquetaPlantilla,
  permitirPlantilla = true,
  invalido = false,
}: {
  id: string;
  valor: string;
  onCambiar: (valor: string) => void;
  alumnos: AlumnoOpcion[];
  etiquetaPlantilla: string;
  permitirPlantilla?: boolean;
  invalido?: boolean;
}) {
  const activos = alumnos.filter((a) => a.activo);
  const inactivos = alumnos.filter((a) => !a.activo);

  return (
    <Select
      value={valor || (permitirPlantilla ? PLANTILLA : "")}
      onValueChange={(v) => onCambiar(v === PLANTILLA ? "" : v)}
    >
      <SelectTrigger id={id} className="w-full" aria-invalid={invalido}>
        <SelectValue placeholder="Elegí un alumno" />
      </SelectTrigger>
      <SelectContent>
        {permitirPlantilla && <SelectItem value={PLANTILLA}>{etiquetaPlantilla}</SelectItem>}
        {activos.length > 0 && (
          <>
            {permitirPlantilla && <SelectSeparator />}
            <SelectGroup>
              <SelectLabel>Alumnos activos</SelectLabel>
              {activos.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.nombre} {a.apellido}
                </SelectItem>
              ))}
            </SelectGroup>
          </>
        )}
        {inactivos.length > 0 && (
          <>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>Inactivos</SelectLabel>
              {inactivos.map((a) => (
                <SelectItem key={a.id} value={a.id}>
                  {a.nombre} {a.apellido}
                </SelectItem>
              ))}
            </SelectGroup>
          </>
        )}
      </SelectContent>
    </Select>
  );
}
