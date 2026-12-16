import { CAMPOS_PARAMETROS, type Parametros } from "@/modulos/rutinas/esquemas";
import { fechaFin } from "@/modulos/rutinas/estado";
import { formatearFecha } from "@/lib/fechas";
import { nombreVisible } from "@/modulos/ejercicios/utilidades";
import type { Configuracion } from "@/modulos/configuracion/consultas";
import type { RutinaCompleta } from "@/modulos/rutinas/consultas";

/**
 * Todo lo que necesita el PDF, ya resuelto y serializable: la página lo arma en
 * el servidor y el navegador solo dibuja. Las imágenes van como paths de Storage.
 */
export type DatosPdf = {
  rutina: {
    nombre: string;
    para: string | null; // "Lucía Pérez" (null en plantillas)
    periodo: string | null; // "15 dic 2026 – 11 ene 2027 · 4 semanas"
    objetivo: string | null;
    notas: string | null;
  };
  dias: {
    nombre: string;
    indicaciones: string | null;
    ejercicios: (Parametros & {
      nombre: string;
      imagenes: { bucket: "ejercicios"; path: string }[];
    })[];
  }[];
  progresiones: { semana: number; descripciones: string[] }[];
  marca: {
    nombre: string | null;
    contacto: string[];
    logo: { bucket: "marca"; path: string } | null;
    textoPie: string | null;
  };
};

function periodo(rutina: RutinaCompleta): string | null {
  const partes: string[] = [];
  if (rutina.fecha_inicio) {
    const fin = fechaFin(rutina);
    partes.push(
      fin
        ? `${formatearFecha(rutina.fecha_inicio)} – ${formatearFecha(fin)}`
        : `Desde el ${formatearFecha(rutina.fecha_inicio)}`,
    );
  }
  if (rutina.semanas) partes.push(rutina.semanas === 1 ? "1 semana" : `${rutina.semanas} semanas`);
  return partes.length > 0 ? partes.join(" · ") : null;
}

type DatosContacto = Pick<Configuracion, "telefono" | "instagram" | "email">;

/** Contacto del entrenador tal como sale en el PDF (también lo usa la vista previa de Ajustes). */
export function contactoMarca(config: DatosContacto | null): string[] {
  if (!config) return [];
  const instagram = config.instagram?.trim().replace(/^@/, "");
  return [config.telefono?.trim(), instagram && `@${instagram}`, config.email?.trim()].filter(
    (v): v is string => Boolean(v),
  );
}

export function armarDatosPdf(rutina: RutinaCompleta, config: Configuracion | null): DatosPdf {
  const porSemana = new Map<number, string[]>();
  for (const p of rutina.progresiones) {
    porSemana.set(p.semana, [...(porSemana.get(p.semana) ?? []), p.descripcion]);
  }

  return {
    rutina: {
      nombre: rutina.nombre,
      para: rutina.alumno ? `${rutina.alumno.nombre} ${rutina.alumno.apellido}` : null,
      periodo: periodo(rutina),
      objetivo: rutina.objetivo,
      notas: rutina.notas,
    },
    dias: rutina.dias.map((dia) => ({
      nombre: dia.nombre,
      indicaciones: dia.indicaciones,
      ejercicios: dia.ejercicios.map((item) => ({
        ...(Object.fromEntries(CAMPOS_PARAMETROS.map((c) => [c, item[c]])) as Parametros),
        nombre: nombreVisible(item.ejercicio),
        imagenes: [item.ejercicio.imagen_inicio, item.ejercicio.imagen_fin]
          .filter((path): path is string => Boolean(path))
          .map((path) => ({ bucket: "ejercicios" as const, path })),
      })),
    })),
    progresiones: [...porSemana].map(([semana, descripciones]) => ({ semana, descripciones })),
    marca: {
      nombre: config?.nombre_entrenador?.trim() || null,
      contacto: contactoMarca(config),
      logo: config?.logo_path ? { bucket: "marca", path: config.logo_path } : null,
      textoPie: config?.texto_pie_pdf?.trim() || null,
    },
  };
}

/** "Fuerza enero - Lucía Pérez.pdf", sin caracteres que los sistemas de archivos rechazan. */
export function nombreArchivoPdf(datos: DatosPdf): string {
  const base = [datos.rutina.nombre, datos.rutina.para].filter(Boolean).join(" - ");
  const limpio = base.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim();
  return `${limpio || "Rutina"}.pdf`;
}
