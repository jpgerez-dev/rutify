"use client";

import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  GripVerticalIcon,
  Loader2Icon,
  MoreVerticalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { useId, useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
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
import { cn } from "@/lib/utils";
import { ImagenEjercicio } from "@/modulos/ejercicios/componentes/imagen-ejercicio";
import { nombreVisible } from "@/modulos/ejercicios/utilidades";

import { eliminarDia, reordenarDias, reordenarEjercicios } from "../../acciones";
import type { DiaDeRutina, EjercicioDeDia } from "../../consultas";
import { resumenParametros } from "../../esquemas";
import { esProvisorio, useConstructor } from "./contexto";

function FilaEjercicio({ item, numero }: { item: EjercicioDeDia; numero: number }) {
  const { abrirEditor } = useConstructor();
  const nombre = nombreVisible(item.ejercicio);
  const resumen = resumenParametros(item);
  const provisorio = esProvisorio(item.id);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id, disabled: provisorio });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "flex items-center bg-card",
        isDragging && "relative z-10 rounded-xl shadow-lg ring-1 ring-border",
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        aria-label={`Mover ${nombre}`}
        disabled={provisorio}
        className="grid h-18 w-11 shrink-0 cursor-grab touch-none place-items-center text-muted-foreground active:cursor-grabbing disabled:cursor-default disabled:opacity-40"
        {...attributes}
        {...listeners}
      >
        <GripVerticalIcon className="size-5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => abrirEditor(item.id)}
        disabled={provisorio}
        className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pr-3 text-left transition-colors hover:bg-muted/50 active:bg-muted disabled:pointer-events-none"
      >
        <ImagenEjercicio path={item.ejercicio.imagen_inicio} alt="" sizes="64px" className="w-16 shrink-0" />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 leading-snug font-medium">
            <span className="text-muted-foreground tabular-nums">{numero}.</span> {nombre}
          </span>
          {provisorio ? (
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Loader2Icon className="size-3.5 animate-spin" aria-hidden /> Agregando…
            </span>
          ) : resumen ? (
            <span className="block truncate text-sm text-muted-foreground">{resumen}</span>
          ) : (
            <span className="block truncate text-sm font-medium text-primary">
              Tocá para cargar series y reps
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

export function DiaRutina({ dia, indice, total }: { dia: DiaDeRutina; indice: number; total: number }) {
  const { rutinaId, dias, ejecutar, abrirSelector, abrirDialogoDia } = useConstructor();
  const [confirmarBorrado, setConfirmarBorrado] = useState(false);
  const idDnd = useId();
  const ids = dia.ejercicios.map((e) => e.id);

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const nombreDe = (id: UniqueIdentifier) => {
    const item = dia.ejercicios.find((e) => e.id === id);
    return item ? nombreVisible(item.ejercicio) : "el ejercicio";
  };
  const posicionDe = (id: UniqueIdentifier) => ids.indexOf(String(id)) + 1;
  const anuncios: Announcements = {
    onDragStart: ({ active }) => `Agarraste ${nombreDe(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${nombreDe(active.id)} va a la posición ${posicionDe(over.id)} de ${ids.length}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `Soltaste ${nombreDe(active.id)} en la posición ${posicionDe(over.id)}.` : `Soltaste ${nombreDe(active.id)}.`,
    onDragCancel: ({ active }) => `Cancelaste. ${nombreDe(active.id)} volvió a su lugar.`,
  };

  function alSoltar({ active, over }: DragEndEvent) {
    // Mientras se guarda un ejercicio recién agregado, todavía no tiene id real.
    if (!over || active.id === over.id || ids.some(esProvisorio)) return;
    const nuevos = arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    ejecutar({ tipo: "ordenarEjercicios", diaId: dia.id, ids: nuevos }, () =>
      reordenarEjercicios(dia.id, nuevos),
    );
  }

  function mover(desplazamiento: -1 | 1) {
    const idsDias = dias.map((d) => d.id);
    const nuevos = arrayMove(idsDias, indice, indice + desplazamiento);
    ejecutar({ tipo: "ordenarDias", ids: nuevos }, () => reordenarDias(rutinaId, nuevos));
  }

  function borrar() {
    setConfirmarBorrado(false);
    ejecutar({ tipo: "quitarDia", diaId: dia.id }, () => eliminarDia(dia.id));
  }

  const cantidad = dia.ejercicios.length;

  return (
    <section aria-labelledby={`dia-${dia.id}`} className="overflow-hidden rounded-2xl border bg-card">
      <header className="flex items-start gap-2 border-b bg-muted/30 py-2 pr-2 pl-4">
        <button
          type="button"
          onClick={() => abrirDialogoDia(dia.id)}
          className="min-w-0 flex-1 py-1.5 text-left"
        >
          <h2 id={`dia-${dia.id}`} className="font-semibold break-words">
            {dia.nombre}
          </h2>
          {dia.indicaciones ? (
            <p className="mt-0.5 text-sm whitespace-pre-wrap text-muted-foreground">{dia.indicaciones}</p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {cantidad === 0 ? "Sin ejercicios" : cantidad === 1 ? "1 ejercicio" : `${cantidad} ejercicios`}
            </p>
          )}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={`Opciones de ${dia.nombre}`}>
              <MoreVerticalIcon />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuItem onSelect={() => abrirDialogoDia(dia.id)}>
              <PencilIcon /> Nombre e indicaciones
            </DropdownMenuItem>
            <DropdownMenuItem disabled={indice === 0} onSelect={() => mover(-1)}>
              <ArrowUpIcon /> Subir día
            </DropdownMenuItem>
            <DropdownMenuItem disabled={indice === total - 1} onSelect={() => mover(1)}>
              <ArrowDownIcon /> Bajar día
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => (cantidad > 0 ? setConfirmarBorrado(true) : borrar())}
            >
              <Trash2Icon /> Eliminar día
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {cantidad > 0 && (
        <DndContext
          id={idDnd}
          sensors={sensores}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis, restrictToParentElement]}
          onDragEnd={alSoltar}
          accessibility={{
            announcements: anuncios,
            screenReaderInstructions: {
              draggable:
                "Para mover un ejercicio, presioná espacio o Enter. Movelo con las flechas y soltalo con espacio o Enter. Escape cancela.",
            },
          }}
        >
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ol className="divide-y">
              {dia.ejercicios.map((item, i) => (
                <FilaEjercicio key={item.id} item={item} numero={i + 1} />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      <div className={cn("p-3", cantidad > 0 && "border-t")}>
        <Button variant="outline" className="w-full" onClick={() => abrirSelector(dia.id)}>
          <PlusIcon /> Agregar ejercicio
        </Button>
      </div>

      <AlertDialog open={confirmarBorrado} onOpenChange={setConfirmarBorrado}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar «{dia.nombre}»?</AlertDialogTitle>
            <AlertDialogDescription>
              Se {cantidad === 1 ? "quita su ejercicio" : `quitan sus ${cantidad} ejercicios`} con las
              series y repeticiones cargadas. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={borrar}>
              Eliminar día
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
