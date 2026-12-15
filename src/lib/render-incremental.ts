"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Para listas largas (biblioteca de ejercicios): renderiza de a `pagina`
 * elementos y suma otra tanda cuando el centinela se acerca a la pantalla.
 * Cuando cambia `clave` (los filtros) vuelve a la primera tanda.
 */
export function useRenderIncremental<T>(items: T[], clave: string, pagina = 40) {
  const [estado, setEstado] = useState({ clave, limite: pagina });
  const limite = estado.clave === clave ? estado.limite : pagina;
  const hayMas = items.length > limite;

  const cargarMas = useCallback(
    () => setEstado({ clave, limite: limite + pagina }),
    [clave, limite, pagina],
  );

  const centinela = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const elemento = centinela.current;
    if (!elemento || !hayMas) return;
    const observador = new IntersectionObserver(
      (entradas) => {
        if (entradas.some((e) => e.isIntersecting)) cargarMas();
      },
      { rootMargin: "800px 0px" },
    );
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [hayMas, cargarMas]);

  return { visibles: items.slice(0, limite), hayMas, cargarMas, centinela };
}
