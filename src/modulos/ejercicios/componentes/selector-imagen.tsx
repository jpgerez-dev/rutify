"use client";

import { ImagePlusIcon, Loader2Icon, RefreshCwIcon, Trash2Icon } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ErrorImagen, prepararImagen } from "@/lib/imagenes-navegador";
import { cn } from "@/lib/utils";

import { urlImagenEjercicio } from "../utilidades";

/** Estado de una foto en el formulario. */
export type EstadoImagen =
  | { tipo: "guardada"; path: string }
  | { tipo: "nueva"; blob: Blob; url: string }
  | { tipo: "vacia" };

export function SelectorImagen({
  etiqueta,
  valor,
  onCambio,
  deshabilitado = false,
}: {
  etiqueta: string;
  valor: EstadoImagen;
  onCambio: (valor: EstadoImagen) => void;
  deshabilitado?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const url =
    valor.tipo === "guardada"
      ? urlImagenEjercicio(valor.path)
      : valor.tipo === "nueva"
        ? valor.url
        : null;

  function reemplazar(nuevo: EstadoImagen) {
    if (valor.tipo === "nueva") URL.revokeObjectURL(valor.url);
    setError(null);
    onCambio(nuevo);
  }

  async function alElegir(evento: ChangeEvent<HTMLInputElement>) {
    const elemento = evento.target;
    const archivo = elemento.files?.[0];
    if (!archivo) return;

    setProcesando(true);
    setError(null);
    try {
      const blob = await prepararImagen(archivo);
      reemplazar({ tipo: "nueva", blob, url: URL.createObjectURL(blob) });
    } catch (e) {
      const mensaje =
        e instanceof ErrorImagen ? e.message : "No pudimos procesar la foto. Probá con otra.";
      setError(mensaje);
      toast.error(mensaje);
    } finally {
      // Se vacía recién acá, con el archivo ya leído. Así se puede volver a elegir la misma foto.
      elemento.value = "";
      setProcesando(false);
    }
  }

  const inactivo = deshabilitado || procesando;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="text-sm font-medium">{etiqueta}</span>
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={inactivo}
        aria-label={url ? `Cambiar foto de ${etiqueta.toLowerCase()}` : `Agregar foto de ${etiqueta.toLowerCase()}`}
        className={cn(
          "relative aspect-[3/2] w-full overflow-hidden rounded-xl border transition-colors",
          "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60",
          url ? "bg-white" : "border-2 border-dashed bg-muted/40 hover:bg-muted",
        )}
      >
        {url ? (
          <Image src={url} alt="" fill sizes="(min-width: 640px) 300px, 50vw" className="object-contain" />
        ) : (
          <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-sm text-muted-foreground">
            <ImagePlusIcon className="size-6" aria-hidden />
            Agregar foto
          </span>
        )}
        {procesando && (
          <span className="absolute inset-0 grid place-items-center bg-background/70">
            <Loader2Icon className="size-6 animate-spin" aria-label="Procesando foto" />
          </span>
        )}
      </button>

      {url && (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => input.current?.click()}
            disabled={inactivo}
            className="px-2"
          >
            <RefreshCwIcon /> Cambiar
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => reemplazar({ tipo: "vacia" })}
            disabled={inactivo}
            className="px-2 text-destructive hover:text-destructive"
          >
            <Trash2Icon /> Quitar
          </Button>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <input
        ref={input}
        type="file"
        // .heic/.heif explícitos: en la compu image/* no siempre los incluye. En iOS
        // no cambia nada (el selector de fotos ya entrega HEIC o JPEG según el modo).
        accept="image/*,.heic,.heif"
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        onChange={alElegir}
      />
    </div>
  );
}
