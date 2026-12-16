"use client";

import { Loader2Icon, MoreVerticalIcon, PencilIcon, Trash2Icon } from "lucide-react";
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
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { eliminarRutina } from "../acciones";

export function AccionesRutina({
  rutinaId,
  nombre,
  alumnoId,
}: {
  rutinaId: string;
  nombre: string;
  alumnoId: string | null;
}) {
  const router = useRouter();
  const [pendiente, iniciarTransicion] = useTransition();
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);

  function borrar() {
    iniciarTransicion(async () => {
      const resultado = await eliminarRutina(rutinaId);
      setConfirmarBorrado(false);
      if (!resultado.ok) {
        toast.error(resultado.error);
        return;
      }
      toast.success("Rutina eliminada.");
      router.replace(alumnoId ? `/alumnos/${alumnoId}` : "/rutinas?vista=plantillas");
    });
  }

  return (
    <>
      <Button variant="outline" asChild className="flex-1 sm:flex-none">
        <Link href={`/rutinas/${rutinaId}/editar`}>
          <PencilIcon /> Editar datos
        </Link>
      </Button>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Más acciones" disabled={pendiente}>
            {pendiente ? <Loader2Icon className="animate-spin" /> : <MoreVerticalIcon />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirmarBorrado(true)}>
            <Trash2Icon /> Eliminar rutina
          </DropdownMenuItem>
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
              Se borran sus días, ejercicios y progresión. Los ejercicios de la biblioteca no se
              tocan. Esta acción no se puede deshacer.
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
