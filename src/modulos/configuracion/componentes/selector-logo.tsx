"use client";

import { ImageIcon, ImagePlusIcon, Loader2Icon, RefreshCwIcon, Trash2Icon } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type ChangeEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { ErrorImagen, prepararImagen } from "@/lib/imagenes-navegador";
import { cn } from "@/lib/utils";

import { urlLogo } from "../utilidades";

/** Estado del logo en el formulario. */
export type EstadoLogo =
  | { tipo: "guardado"; path: string }
  | { tipo: "nuevo"; blob: Blob; url: string }
  | { tipo: "vacio" };

/** URL para mostrar el logo (Storage o el archivo recién elegido). */
export function urlEstadoLogo(estado: EstadoLogo): string | null {
  if (estado.tipo === "guardado") return urlLogo(estado.path);
  if (estado.tipo === "nuevo") return estado.url;
  return null;
}

export function SelectorLogo({
  valor,
  onCambio,
  deshabilitado = false,
}: {
  valor: EstadoLogo;
  onCambio: (valor: EstadoLogo) => void;
  deshabilitado?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [procesando, setProcesando] = useState(false);
  const url = urlEstadoLogo(valor);

  function reemplazar(nuevo: EstadoLogo) {
    if (valor.tipo === "nuevo") URL.revokeObjectURL(valor.url);
    onCambio(nuevo);
  }

  async function alElegir(evento: ChangeEvent<HTMLInputElement>) {
    const elemento = evento.target;
    const archivo = elemento.files?.[0];
    if (!archivo) return;

    setProcesando(true);
    try {
      const blob = await prepararImagen(archivo, { conservarTransparencia: true });
      reemplazar({ tipo: "nuevo", blob, url: URL.createObjectURL(blob) });
    } catch (error) {
      toast.error(error instanceof ErrorImagen ? error.message : "No pudimos procesar la imagen.");
    } finally {
      // Se vacía recién acá, con el archivo ya leído. Así se puede volver a elegir el mismo.
      elemento.value = "";
      setProcesando(false);
    }
  }

  const inactivo = deshabilitado || procesando;
  const elegir = () => input.current?.click();

  return (
    <div className="flex items-center gap-4">
      {/* Solo muestra el logo: las acciones van en los botones de al lado. */}
      <div
        className={cn(
          "relative size-24 shrink-0 overflow-hidden rounded-xl border",
          // Fondo blanco: así se ve sobre la hoja del PDF (también en modo oscuro).
          url ? "bg-white" : "border-2 border-dashed bg-muted/40",
        )}
      >
        {url ? (
          <Image src={url} alt="Tu logo" fill sizes="96px" className="object-contain p-2" />
        ) : (
          <ImageIcon className="absolute inset-0 m-auto size-7 text-muted-foreground" aria-hidden />
        )}
        {procesando && (
          <span className="absolute inset-0 grid place-items-center bg-background/70">
            <Loader2Icon className="size-6 animate-spin" aria-label="Procesando logo" />
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {url ? (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={elegir} disabled={inactivo}>
              <RefreshCwIcon /> Cambiar
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => reemplazar({ tipo: "vacio" })}
              disabled={inactivo}
              className="text-destructive hover:text-destructive"
            >
              <Trash2Icon /> Quitar
            </Button>
          </div>
        ) : (
          <Button type="button" variant="outline" onClick={elegir} disabled={inactivo} className="self-start">
            <ImagePlusIcon /> Subir logo
          </Button>
        )}
        <p className="text-sm text-muted-foreground">
          JPG o PNG. Si tiene fondo transparente, se mantiene.
        </p>
      </div>

      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/*"
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        onChange={alElegir}
      />
    </div>
  );
}
