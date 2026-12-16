"use client";

import {
  BookmarkPlusIcon,
  CopyIcon,
  CopyPlusIcon,
  Loader2Icon,
  MoreVerticalIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { eliminarRutina } from "../acciones";
import { DialogoDuplicar, type ModoDuplicar, type RutinaADuplicar } from "./dialogo-duplicar";
import type { AlumnoOpcion } from "./selector-alumno";

export function AccionesRutina({
  rutina,
  alumnos,
  pdf,
}: {
  rutina: RutinaADuplicar;
  alumnos: AlumnoOpcion[];
  /** Botón del PDF (lo arma la página, que tiene los datos). */
  pdf: React.ReactNode;
}) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  // Se conserva el modo al cerrar para que el diálogo no cambie durante la animación.
  const [duplicar, setDuplicar] = useState<{ abierto: boolean; modo: ModoDuplicar }>({
    abierto: false,
    modo: "duplicar",
  });
  const esPlantilla = rutina.alumno_id === null;
  const abrirDuplicar = (modo: ModoDuplicar) => setDuplicar({ abierto: true, modo });

  function borrar() {
    iniciarTransicion(async () => {
      const resultado = await eliminarRutina(rutina.id);
      setConfirmarBorrado(false);
      if (!resultado.ok) {
        toast.error(resultado.error);
        return;
      }
      toast.success(esPlantilla ? "Plantilla eliminada." : "Rutina eliminada.");
      router.replace(rutina.alumno_id ? `/alumnos/${rutina.alumno_id}` : "/rutinas?vista=plantillas");
    });
  }

  return (
    <>
      {esPlantilla ? (
        <>
          <Button className="flex-1 sm:flex-none" onClick={() => abrirDuplicar("usar")}>
            <CopyPlusIcon /> Usar plantilla
          </Button>
          {pdf}
        </>
      ) : (
        <>
          {pdf}
          <Button variant="outline" asChild>
            <Link href={`/rutinas/${rutina.id}/editar`}>
              <PencilIcon /> Editar
            </Link>
          </Button>
        </>
      )}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Más acciones" disabled={pendiente}>
            {pendiente ? <Loader2Icon className="animate-spin" /> : <MoreVerticalIcon />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          {esPlantilla && (
            <DropdownMenuItem asChild>
              <Link href={`/rutinas/${rutina.id}/editar`}>
                <PencilIcon /> Editar datos
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem onSelect={() => abrirDuplicar("duplicar")}>
            <CopyIcon /> {esPlantilla ? "Duplicar plantilla" : "Duplicar"}
          </DropdownMenuItem>
          {!esPlantilla && (
            <DropdownMenuItem onSelect={() => abrirDuplicar("plantilla")}>
              <BookmarkPlusIcon /> Guardar como plantilla
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirmarBorrado(true)}>
            <Trash2Icon /> {esPlantilla ? "Eliminar plantilla" : "Eliminar rutina"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DialogoDuplicar
        modo={duplicar.modo}
        rutina={rutina}
        alumnos={alumnos}
        abierto={duplicar.abierto}
        onCambiarAbierto={(abierto) => setDuplicar((d) => ({ ...d, abierto }))}
      />

      <AlertDialog
        open={confirmarBorrado}
        onOpenChange={(abierto) => !pendiente && setConfirmarBorrado(abierto)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar «{rutina.nombre}»?</AlertDialogTitle>
            <AlertDialogDescription>
              Se borran sus días, ejercicios y progresión. Los ejercicios de la biblioteca no se
              tocan
              {esPlantilla ? ", y las rutinas que ya creaste con esta plantilla tampoco" : ""}. Esta
              acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pendiente}>Cancelar</AlertDialogCancel>
            <Button variant="destructive" onClick={borrar} disabled={pendiente}>
              {pendiente && <Loader2Icon className="animate-spin" />}
              {pendiente ? "Eliminando…" : "Eliminar"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
