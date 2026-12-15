import { cn } from "@/lib/utils";

/** Bloque con título de las páginas de detalle (ficha de alumno, de ejercicio…). */
export function SeccionFicha({
  titulo,
  children,
  className,
}: {
  titulo: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border bg-card p-4 sm:p-5", className)}>
      <h2 className="mb-2 text-sm font-medium text-muted-foreground">{titulo}</h2>
      {children}
    </section>
  );
}

/** Fila etiqueta/valor dentro de un <dl>. */
export function DatoFicha({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm not-last:border-b">
      <dt className="text-muted-foreground">{etiqueta}</dt>
      <dd className="min-w-0 text-right font-medium break-words">{children}</dd>
    </div>
  );
}

export const SIN_DATO = <span className="font-normal text-muted-foreground">Sin cargar</span>;
