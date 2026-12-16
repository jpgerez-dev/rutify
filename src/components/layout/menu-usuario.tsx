"use client";

import { LogOutIcon, MonitorIcon, MoonIcon, SunIcon, UserIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cerrarSesion } from "@/modulos/auth/acciones";

export const OPCIONES_TEMA = [
  { valor: "light", etiqueta: "Claro", icono: SunIcon },
  { valor: "dark", etiqueta: "Oscuro", icono: MoonIcon },
  { valor: "system", etiqueta: "Según el sistema", icono: MonitorIcon },
] as const;

export function MenuUsuario({ email }: { email: string | null }) {
  const { theme, setTheme } = useTheme();
  const [pendiente, iniciarTransicion] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Menú de la cuenta">
          <UserIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        {email && (
          <>
            <DropdownMenuLabel className="truncate font-normal text-muted-foreground">
              {email}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuLabel>Tema</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
          {OPCIONES_TEMA.map(({ valor, etiqueta, icono: Icono }) => (
            <DropdownMenuRadioItem key={valor} value={valor}>
              <Icono /> {etiqueta}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={pendiente}
          onSelect={(evento) => {
            evento.preventDefault();
            iniciarTransicion(() => cerrarSesion());
          }}
        >
          <LogOutIcon />
          {pendiente ? "Cerrando sesión…" : "Cerrar sesión"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
