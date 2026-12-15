"use client";

import {
  ArchiveIcon,
  ArchiveRestoreIcon,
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

import { archivarEjercicio, eliminarEjercicio } from "../acciones";

export function AccionesEjercicio({
  ejercicioId,
  nombre,
  esPropio,
  archivado,
  cantidadUsos,
}: {
  ejercicioId: string;
  nombre: string;
  esPropio: boolean;
  archivado: boolean;
  cantidadUsos: number;
}) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);

  function alternarArchivado() {
    iniciarTransicion(async () => {
      const resultado = await archivarEjercicio(ejercicioId, !archivado);
      if (!resultado.ok) {
        toast.error(resultado.error);
        return;
      }
      toast.success(archivado ? "Ejercicio restaurado." : "Ejercicio archivado.");
      router.refresh();
    });
  }

  function borrar() {
    iniciarTransicion(async () => {
      const resultado = await eliminarEjercicio(ejercicioId);
      if (!resultado.ok) {
        setConfirmarBorrado(false);
        toast.error(resultado.error);
        return;
      }
      setConfirmarBorrado(false);
      toast.success("Ejercicio eliminado.");
      router.replace("/ejercicios");
    });
  }

  return (
    <>
      <Button variant="outline" asChild>
        <Link href={`/ejercicios/${ejercicioId}/editar`}>
          <PencilIcon /> Editar
        </Link>
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Más acciones" disabled={pendiente}>
            {pendiente ? <Loader2Icon className="animate-spin" /> : <MoreVerticalIcon />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem onSelect={alternarArchivado}>
            {archivado ? <ArchiveRestoreIcon /> : <ArchiveIcon />}
            {archivado ? "Restaurar a la biblioteca" : "Archivar (ocultar)"}
          </DropdownMenuItem>
          {esPropio && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onSelect={() => setConfirmarBorrado(true)}>
                <Trash2Icon /> Eliminar ejercicio
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <AlertDialog
        open={confirmarBorrado}
        onOpenChange={(abierto) => !pendiente && setConfirmarBorrado(abierto)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar «{nombre}»?</AlertDialogTitle>
            <AlertDialogDescription>
              {cantidadUsos > 0
                ? `Está en ${cantidadUsos === 1 ? "una rutina" : `${cantidadUsos} rutinas`}, así que no se puede eliminar. Archivalo para ocultarlo de la biblioteca sin tocar esas rutinas.`
                : "Se borran también sus fotos. Esta acción no se puede deshacer."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pendiente}>Cancelar</AlertDialogCancel>
            {cantidadUsos > 0 ? (
              <Button
                variant="outline"
                onClick={() => {
                  setConfirmarBorrado(false);
                  if (!archivado) alternarArchivado();
                }}
                disabled={pendiente}
              >
                <ArchiveIcon /> {archivado ? "Ya está archivado" : "Archivar"}
              </Button>
            ) : (
              <Button variant="destructive" onClick={borrar} disabled={pendiente}>
                {pendiente && <Loader2Icon className="animate-spin" />}
                {pendiente ? "Eliminando…" : "Eliminar"}
              </Button>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
