"use client";

import { CheckIcon, Loader2Icon, LogOutIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore, useTransition } from "react";

import { OPCIONES_TEMA } from "@/components/layout/menu-usuario";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { cerrarSesion } from "@/modulos/auth/acciones";

const suscribirNada = () => () => {};

/** El tema elegido solo se conoce en el navegador: antes de hidratar no se marca ninguno. */
function useMontado() {
  return useSyncExternalStore(
    suscribirNada,
    () => true,
    () => false,
  );
}

/** Tema y sesión (lo mismo que el menú de la cuenta, a mano en el celular). */
export function AjustesCuenta({ email }: { email: string | null }) {
  const { theme, setTheme } = useTheme();
  const montado = useMontado();
  const [cerrando, iniciarCierre] = useTransition();
  const temaActual = montado ? (theme ?? "system") : null;

  return (
    <section aria-labelledby="cuenta" className="mt-10 flex flex-col gap-6 border-t pt-8">
      <div>
        <h2 id="cuenta" className="font-medium">
          Cuenta
        </h2>
        {email && <p className="text-sm break-all text-muted-foreground">Ingresaste como {email}</p>}
      </div>

      <div className="flex flex-col gap-2">
        <p id="tema" className="text-sm font-medium">
          Tema
        </p>
        <div role="radiogroup" aria-labelledby="tema" className="flex flex-col overflow-hidden rounded-xl border sm:max-w-sm">
          {OPCIONES_TEMA.map(({ valor, etiqueta, icono: Icono }) => {
            const elegido = temaActual === valor;
            return (
              <button
                key={valor}
                type="button"
                role="radio"
                aria-checked={elegido}
                onClick={() => setTheme(valor)}
                className={cn(
                  "flex h-12 items-center gap-3 border-b px-4 text-left text-sm transition-colors last:border-b-0 md:h-10",
                  "focus-visible:bg-muted focus-visible:outline-none",
                  elegido ? "bg-accent/50 font-medium" : "hover:bg-muted",
                )}
              >
                <Icono className="size-4 text-muted-foreground" aria-hidden />
                <span className="flex-1">{etiqueta}</span>
                {elegido && <CheckIcon className="size-4 text-primary" aria-hidden />}
              </button>
            );
          })}
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        disabled={cerrando}
        onClick={() => iniciarCierre(() => cerrarSesion())}
        className="text-destructive hover:text-destructive sm:self-start"
      >
        {cerrando ? <Loader2Icon className="animate-spin" /> : <LogOutIcon />}
        {cerrando ? "Cerrando sesión…" : "Cerrar sesión"}
      </Button>
    </section>
  );
}
