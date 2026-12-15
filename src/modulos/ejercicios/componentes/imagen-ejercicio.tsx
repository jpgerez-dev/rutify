import { ImageOffIcon } from "lucide-react";
import Image from "next/image";

import { cn } from "@/lib/utils";

import { urlImagenEjercicio } from "../utilidades";

/**
 * Imagen de un ejercicio en una caja 3:2 (el formato del dataset), o un
 * placeholder si no tiene. Fondo blanco: las fotos del dataset son sobre blanco.
 */
export function ImagenEjercicio({
  path,
  alt,
  sizes,
  prioridad = false,
  ajuste = "cover",
  className,
}: {
  path: string | null;
  alt: string;
  sizes: string;
  prioridad?: boolean;
  ajuste?: "cover" | "contain";
  className?: string;
}) {
  const url = urlImagenEjercicio(path);

  return (
    <span
      className={cn(
        "relative block aspect-[3/2] overflow-hidden rounded-lg border bg-white",
        !url && "bg-muted",
        className,
      )}
    >
      {url ? (
        <Image
          src={url}
          alt={alt}
          fill
          sizes={sizes}
          priority={prioridad}
          className={ajuste === "cover" ? "object-cover" : "object-contain"}
        />
      ) : (
        <span className="absolute inset-0 grid place-items-center text-muted-foreground">
          <ImageOffIcon className="size-5" aria-label="Sin imagen" />
        </span>
      )}
    </span>
  );
}
