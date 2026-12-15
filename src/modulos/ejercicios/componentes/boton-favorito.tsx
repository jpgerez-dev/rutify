"use client";

import { StarIcon } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { marcarFavorito } from "../acciones";

/** Estrella de favorito con respuesta instantánea (se revierte si falla). */
export function BotonFavorito({
  ejercicioId,
  favorito,
  nombre,
  variante = "icono",
  className,
}: {
  ejercicioId: string;
  favorito: boolean;
  nombre: string;
  variante?: "icono" | "boton";
  className?: string;
}) {
  const [, iniciarTransicion] = useTransition();
  const [favoritoOptimista, setFavoritoOptimista] = useOptimistic(favorito);

  function alternar() {
    const nuevo = !favoritoOptimista;
    iniciarTransicion(async () => {
      setFavoritoOptimista(nuevo);
      const resultado = await marcarFavorito(ejercicioId, nuevo);
      if (!resultado.ok) toast.error(resultado.error);
    });
  }

  const estrella = (
    <StarIcon
      className={cn(
        "transition-colors",
        favoritoOptimista ? "fill-amber-400 text-amber-500" : "text-muted-foreground",
      )}
      aria-hidden
    />
  );

  if (variante === "boton") {
    return (
      <Button
        type="button"
        variant="outline"
        aria-pressed={favoritoOptimista}
        onClick={alternar}
        className={className}
      >
        {estrella}
        {favoritoOptimista ? "Favorito" : "Marcar favorito"}
      </Button>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-pressed={favoritoOptimista}
      aria-label={favoritoOptimista ? `Quitar ${nombre} de favoritos` : `Marcar ${nombre} como favorito`}
      onClick={alternar}
      className={className}
    >
      {estrella}
    </Button>
  );
}
