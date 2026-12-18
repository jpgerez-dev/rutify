/**
 * Seed de la biblioteca de ejercicios: free-exercise-db (Unlicense) más los
 * ejercicios base de Rutify (máquinas que el dataset no trae).
 *
 *   npm run seed:ejercicios                       # entrenador de ENTRENADOR_EMAIL
 *   npm run seed:ejercicios -- --email otro@x.com # otro entrenador
 *   npm run seed:ejercicios -- --sin-imagenes     # solo filas (imágenes ya subidas)
 *
 * 1. Descarga el JSON del dataset.
 * 2. Copia las imágenes a Storage (bucket "ejercicios", dataset/<id>/{0,1}.jpg),
 *    redimensionadas a 600px de ancho en JPEG. Las que ya están no se vuelven a subir.
 * 3. Inserta los ejercicios que le falten al entrenador (nunca pisa los que ya
 *    tiene: favoritos, archivados y ediciones se respetan) y completa el nombre
 *    en español donde esté vacío.
 * 4. Sincroniza `alias_base` (otros nombres de la biblioteca, de alias-es.json):
 *    esa columna es del seed. Los alias que carga el entrenador (`alias`) no se tocan.
 * 5. Aplica nombres-es-correcciones.json: cambia un nombre en español solo si
 *    todavía tiene el valor viejo (si el entrenador lo renombró, queda el suyo).
 * 6. Agrega los ejercicios de ejercicios-base.json (id_externo "rutify-…", sin
 *    fotos), salvo que el entrenador ya haya creado uno propio con ese nombre.
 *
 * Correrlo de nuevo no duplica nada ni pisa lo que editó el entrenador.
 *
 * Usa la secret key (ignora RLS): es solo para correr en local, nunca en la app.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

import {
  CATEGORIAS,
  EQUIPAMIENTOS,
  MECANICAS,
  MUSCULOS,
  NIVELES_EJERCICIO,
} from "../src/lib/etiquetas";
import { normalizar } from "../src/lib/texto";
import type { Database, TablesInsert, TablesUpdate } from "../src/types/database";

const URL_DATASET = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main";
const BUCKET = "ejercicios";
const ANCHO_IMAGEN = 600;
const CONCURRENCIA = 12;
const LOTE_FILAS = 200;

type EjercicioDataset = {
  id: string;
  name: string;
  force: string | null;
  level: string;
  mechanic: string | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
  images: string[];
};

/** Ejercicio base de Rutify (scripts/datos/ejercicios-base.json), con las claves de la tabla. */
type EjercicioBase = {
  id_externo: string;
  nombre: string;
  nombre_es: string;
  alias_base: string[];
  musculos_primarios: string[];
  musculos_secundarios: string[];
  equipamiento: string;
  categoria: string;
  mecanica: string;
  nivel: string;
};

/** Datos del seed que no vienen del dataset (scripts/datos). */
type DatosLocales = {
  nombresEs: Record<string, string>;
  /** id_externo → otros nombres de la biblioteca (columna alias_base). */
  aliasBase: Record<string, string[]>;
  correcciones: Record<string, { antes: string; despues: string }>;
  base: EjercicioBase[];
};

/** Fila que carga y mantiene el seed (del dataset o base), con todas las columnas. */
type FilaSeed = TablesInsert<"ejercicios"> & {
  id_externo: string;
  nombre: string;
  nombre_es: string | null;
  alias_base: string[];
};

/** Lo que el seed necesita saber de los ejercicios que el entrenador ya tiene. */
type Existente = { nombre_es: string | null; alias_base: string[] };

// -----------------------------------------------------------------------------
// Configuración
// -----------------------------------------------------------------------------
try {
  process.loadEnvFile(".env.local");
} catch {
  // Sin .env.local: se usan las variables del entorno.
}

const { values: opciones } = parseArgs({
  options: {
    email: { type: "string" },
    "sin-imagenes": { type: "boolean", default: false },
  },
});

function requerirVariable(nombre: string): string {
  const valor = process.env[nombre]?.trim();
  if (!valor) {
    console.error(`Falta la variable ${nombre} (ver .env.example).`);
    process.exit(1);
  }
  return valor;
}

const supabase = createClient<Database>(
  requerirVariable("NEXT_PUBLIC_SUPABASE_URL"),
  requerirVariable("SUPABASE_SECRET_KEY"),
  { auth: { persistSession: false, autoRefreshToken: false } },
);

// -----------------------------------------------------------------------------
// Utilidades
// -----------------------------------------------------------------------------

/** Ejecuta `tarea` sobre cada elemento con un máximo de `limite` en paralelo. */
async function enParalelo<T>(items: T[], limite: number, tarea: (item: T) => Promise<void>) {
  let siguiente = 0;
  const trabajadores = Array.from({ length: Math.min(limite, items.length) }, async () => {
    while (siguiente < items.length) {
      const item = items[siguiente++]!;
      await tarea(item);
    }
  });
  await Promise.all(trabajadores);
}

async function descargar(url: string, intentos = 3): Promise<Response> {
  for (let intento = 1; ; intento++) {
    try {
      const respuesta = await fetch(url);
      if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
      return respuesta;
    } catch (error) {
      if (intento >= intentos) throw new Error(`No se pudo descargar ${url}: ${String(error)}`);
      await new Promise((r) => setTimeout(r, 1000 * intento));
    }
  }
}

function leerDatos(archivo: string): unknown {
  return JSON.parse(readFileSync(join(process.cwd(), "scripts", "datos", archivo), "utf8"));
}

function esListaDeTextos(valor: unknown): valor is string[] {
  return Array.isArray(valor) && valor.every((v) => typeof v === "string" && v.trim() !== "");
}

/** Carga y valida los JSON de scripts/datos (un error de tipeo corta antes de escribir). */
function cargarDatosLocales(ejercicios: EjercicioDataset[]): DatosLocales {
  const nombresEs = leerDatos("nombres-es.json") as Record<string, string>;
  const ids = new Set(ejercicios.map((e) => e.id));

  const aliasBase: Record<string, string[]> = {};
  for (const [id, lista] of Object.entries(leerDatos("alias-es.json") as Record<string, unknown>)) {
    if (!esListaDeTextos(lista)) throw new Error(`alias-es.json: ${id} tiene que ser una lista de textos.`);
    if (!ids.has(id)) console.warn(`Aviso: alias-es.json menciona ${id}, que no está en el dataset.`);
    aliasBase[id] = lista;
  }

  const correcciones = leerDatos("nombres-es-correcciones.json") as DatosLocales["correcciones"];
  for (const [id, { antes, despues }] of Object.entries(correcciones)) {
    if (!antes || !despues) throw new Error(`nombres-es-correcciones.json: a ${id} le falta antes o después.`);
    if (nombresEs[id] !== despues) {
      throw new Error(`nombres-es-correcciones.json: ${id} tiene que coincidir con nombres-es.json.`);
    }
  }

  const base = leerDatos("ejercicios-base.json") as EjercicioBase[];
  const idsBase = new Set<string>();
  for (const ejercicio of base) {
    const falla = (problema: string) =>
      new Error(`ejercicios-base.json: ${ejercicio.id_externo ?? "(sin id)"} ${problema}`);
    if (!/^rutify-[a-z0-9-]+$/.test(ejercicio.id_externo ?? "")) {
      throw falla('necesita un id_externo "rutify-…" (minúsculas y guiones).');
    }
    if (idsBase.has(ejercicio.id_externo)) throw falla("está repetido.");
    idsBase.add(ejercicio.id_externo);
    if (!ejercicio.nombre?.trim() || !ejercicio.nombre_es?.trim()) throw falla("necesita nombre y nombre_es.");
    if (!esListaDeTextos(ejercicio.alias_base)) throw falla("alias_base tiene que ser una lista de textos.");
    const musculos = [...ejercicio.musculos_primarios, ...ejercicio.musculos_secundarios];
    if (!musculos.every((m) => incluye(MUSCULOS, m))) throw falla("tiene un músculo desconocido.");
    if (
      !incluye(EQUIPAMIENTOS, ejercicio.equipamiento) ||
      !incluye(CATEGORIAS, ejercicio.categoria) ||
      !incluye(MECANICAS, ejercicio.mecanica) ||
      !incluye(NIVELES_EJERCICIO, ejercicio.nivel)
    ) {
      throw falla("tiene una clave desconocida (ver src/lib/etiquetas.ts).");
    }
  }

  return { nombresEs, aliasBase, correcciones, base };
}

function incluye(lista: readonly string[], valor: unknown): boolean {
  return typeof valor === "string" && lista.includes(valor);
}

/** Para comparar nombres: sin tildes, mayúsculas ni espacios de más. */
function clave(nombre: string): string {
  return normalizar(nombre).replace(/\s+/g, " ");
}

function mismaLista(a: string[], b: string[]) {
  return a.length === b.length && a.every((valor, i) => valor === b[i]);
}

async function buscarEntrenador(email: string): Promise<string> {
  const buscado = email.toLowerCase();
  for (let pagina = 1; ; pagina++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page: pagina, perPage: 1000 });
    if (error) throw new Error(`No se pudieron listar los usuarios: ${error.message}`);
    const usuario = data.users.find((u) => u.email?.toLowerCase() === buscado);
    if (usuario) return usuario.id;
    if (data.users.length < 1000) break;
  }
  console.error(`No existe un usuario con el email ${email} (crealo en Auth → Users).`);
  process.exit(1);
}

// -----------------------------------------------------------------------------
// Imágenes
// -----------------------------------------------------------------------------
async function subirImagenes(ejercicios: EjercicioDataset[]) {
  let subidas = 0;
  let existentes = 0;
  const fallidas: string[] = [];

  await enParalelo(ejercicios, CONCURRENCIA, async (ejercicio) => {
    if (ejercicio.images.length === 0) return;
    const carpeta = `dataset/${ejercicio.id}`;

    const { data: archivos, error } = await supabase.storage.from(BUCKET).list(carpeta);
    if (error) {
      fallidas.push(`${carpeta} (${error.message})`);
      return;
    }
    const yaSubidos = new Set(archivos.map((a) => a.name));

    for (const imagen of ejercicio.images) {
      const nombreArchivo = imagen.split("/").pop()!;
      if (yaSubidos.has(nombreArchivo)) {
        existentes++;
        continue;
      }
      try {
        const original = Buffer.from(await (await descargar(`${URL_DATASET}/exercises/${imagen}`)).arrayBuffer());
        const jpeg = await sharp(original)
          .resize({ width: ANCHO_IMAGEN, withoutEnlargement: true })
          .jpeg({ quality: 78, mozjpeg: true })
          .toBuffer();
        const { error: errorSubida } = await supabase.storage
          .from(BUCKET)
          .upload(`${carpeta}/${nombreArchivo}`, jpeg, {
            contentType: "image/jpeg",
            cacheControl: "31536000",
            upsert: true,
          });
        if (errorSubida) throw new Error(errorSubida.message);
        subidas++;
      } catch (e) {
        fallidas.push(`${carpeta}/${nombreArchivo} (${e instanceof Error ? e.message : String(e)})`);
      }
    }

    const procesadas = subidas + existentes + fallidas.length;
    if (subidas > 0 && procesadas % 100 === 0) {
      console.log(`  …${procesadas} imágenes procesadas`);
    }
  });

  console.log(`Imágenes: ${subidas} subidas, ${existentes} ya estaban, ${fallidas.length} con error.`);
  for (const f of fallidas) console.warn(`  ✗ ${f}`);
  return fallidas.length;
}

// -----------------------------------------------------------------------------
// Filas
// -----------------------------------------------------------------------------
/**
 * Lo que el entrenador ya tiene: los ejercicios del seed por id_externo y los
 * nombres de los que creó él (para no agregar un base que ya armó por su cuenta).
 */
async function ejerciciosDelEntrenador(entrenadorId: string) {
  const delSeed = new Map<string, Existente>();
  const propios = new Map<string, string>();
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase
      .from("ejercicios")
      .select("id, id_externo, nombre, nombre_es, alias_base, es_propio")
      .eq("entrenador_id", entrenadorId)
      .order("id")
      .range(desde, desde + 999);
    if (error) throw new Error(`No se pudieron leer los ejercicios: ${error.message}`);
    for (const fila of data) {
      if (fila.id_externo !== null) {
        delSeed.set(fila.id_externo, { nombre_es: fila.nombre_es, alias_base: fila.alias_base });
      }
      if (fila.es_propio) {
        for (const nombre of [fila.nombre, fila.nombre_es]) if (nombre) propios.set(clave(nombre), nombre);
      }
    }
    if (data.length < 1000) break;
  }
  return { delSeed, propios };
}

/**
 * Cambia un ejercicio del seed (por id_externo). Con `siNombreEs`, solo si el
 * nombre en español todavía es ese: si el entrenador lo cambió, no se pisa.
 */
async function actualizarPorIdExterno(
  entrenadorId: string,
  idExterno: string,
  cambios: TablesUpdate<"ejercicios">,
  siNombreEs?: string | null,
) {
  let consulta = supabase
    .from("ejercicios")
    .update(cambios)
    .eq("entrenador_id", entrenadorId)
    .eq("id_externo", idExterno);
  if (siNombreEs === null) consulta = consulta.is("nombre_es", null);
  else if (siNombreEs !== undefined) consulta = consulta.eq("nombre_es", siNombreEs);
  const { error } = await consulta;
  if (error) throw new Error(`No se pudo actualizar ${idExterno}: ${error.message}`);
}

// Todas las columnas en todas las filas: en un insert múltiple, las que
// faltan en alguna fila llegan como NULL en vez de tomar el default.
function filaDataset(entrenadorId: string, e: EjercicioDataset, datos: DatosLocales): FilaSeed {
  return {
    entrenador_id: entrenadorId,
    id_externo: e.id,
    nombre: e.name,
    nombre_es: datos.nombresEs[e.id] ?? null,
    alias: [],
    alias_base: datos.aliasBase[e.id] ?? [],
    musculos_primarios: e.primaryMuscles,
    musculos_secundarios: e.secondaryMuscles,
    equipamiento: e.equipment,
    categoria: e.category,
    mecanica: e.mechanic,
    nivel: e.level,
    instrucciones: e.instructions,
    instrucciones_es: null,
    imagen_inicio: e.images[0] ? `dataset/${e.images[0]}` : null,
    imagen_fin: e.images[1] ? `dataset/${e.images[1]}` : null,
    es_propio: false,
    favorito: false,
    archivado: false,
  };
}

/** Sin fotos ni instrucciones: el entrenador las carga desde "Editar". */
function filaBase(entrenadorId: string, e: EjercicioBase): FilaSeed {
  return {
    entrenador_id: entrenadorId,
    id_externo: e.id_externo,
    nombre: e.nombre,
    nombre_es: e.nombre_es,
    alias: [],
    alias_base: e.alias_base,
    musculos_primarios: e.musculos_primarios,
    musculos_secundarios: e.musculos_secundarios,
    equipamiento: e.equipamiento,
    categoria: e.categoria,
    mecanica: e.mecanica,
    nivel: e.nivel,
    instrucciones: [],
    instrucciones_es: null,
    imagen_inicio: null,
    imagen_fin: null,
    es_propio: false,
    favorito: false,
    archivado: false,
  };
}

async function insertarFilas(entrenadorId: string, ejercicios: EjercicioDataset[], datos: DatosLocales) {
  const { delSeed, propios } = await ejerciciosDelEntrenador(entrenadorId);
  const delDataset = ejercicios.map((e) => filaDataset(entrenadorId, e, datos));
  const base = datos.base.map((e) => filaBase(entrenadorId, e));

  // Un ejercicio base no se agrega si el entrenador ya creó uno propio con ese
  // nombre (o con uno de sus otros nombres): por ejemplo, su "Sentadilla péndulo".
  const salteados: string[] = [];
  const baseNuevos = base.filter((fila) => {
    if (delSeed.has(fila.id_externo)) return false;
    const propio = [fila.nombre_es, fila.nombre, ...fila.alias_base]
      .map((nombre) => nombre && propios.get(clave(nombre)))
      .find(Boolean);
    if (propio) salteados.push(`${fila.nombre_es} (ya tiene "${propio}")`);
    return !propio;
  });
  const nuevas = [...delDataset.filter((fila) => !delSeed.has(fila.id_externo)), ...baseNuevos];

  for (let i = 0; i < nuevas.length; i += LOTE_FILAS) {
    const { error } = await supabase
      .from("ejercicios")
      .upsert(nuevas.slice(i, i + LOTE_FILAS), {
        onConflict: "entrenador_id,id_externo",
        ignoreDuplicates: true,
      });
    if (error) throw new Error(`No se pudieron insertar ejercicios: ${error.message}`);
  }

  const yaEstaban = [...delDataset, ...base].flatMap((fila) => {
    const existente = delSeed.get(fila.id_externo);
    return existente ? [{ fila, existente }] : [];
  });

  // Ejercicios cargados antes de tener la traducción: completar el nombre.
  const sinNombre = yaEstaban.filter((e) => e.existente.nombre_es === null && e.fila.nombre_es);
  await enParalelo(sinNombre, CONCURRENCIA, ({ fila }) =>
    actualizarPorIdExterno(entrenadorId, fila.id_externo, { nombre_es: fila.nombre_es }, null),
  );

  // Traducciones corregidas: solo donde sigue el nombre viejo.
  const aCorregir = yaEstaban.filter(
    (e) => e.existente.nombre_es === datos.correcciones[e.fila.id_externo]?.antes,
  );
  await enParalelo(aCorregir, CONCURRENCIA, ({ fila }) => {
    const { antes, despues } = datos.correcciones[fila.id_externo]!;
    return actualizarPorIdExterno(entrenadorId, fila.id_externo, { nombre_es: despues }, antes);
  });

  // Otros nombres de la biblioteca: la columna es del seed, se deja igual a los JSON.
  const aliasDistintos = yaEstaban.filter((e) => !mismaLista(e.existente.alias_base, e.fila.alias_base));
  await enParalelo(aliasDistintos, CONCURRENCIA, ({ fila }) =>
    actualizarPorIdExterno(entrenadorId, fila.id_externo, { alias_base: fila.alias_base }),
  );

  console.log(
    `Ejercicios: ${nuevas.length} nuevos (${baseNuevos.length} base), ${yaEstaban.length} ya estaban ` +
      `(${sinNombre.length} nombres completados, ${aCorregir.length} corregidos, ` +
      `${aliasDistintos.length} con otros nombres actualizados).`,
  );
  if (salteados.length > 0) {
    console.log(`Ejercicios base salteados porque ya existen como propios: ${salteados.join("; ")}.`);
  }
}

// -----------------------------------------------------------------------------
// Principal
// -----------------------------------------------------------------------------
async function main() {
  const email = opciones.email ?? requerirVariable("ENTRENADOR_EMAIL");
  const entrenadorId = await buscarEntrenador(email);
  console.log(`Entrenador: ${email}`);

  const ejercicios = (await (await descargar(`${URL_DATASET}/dist/exercises.json`)).json()) as EjercicioDataset[];
  console.log(`Dataset: ${ejercicios.length} ejercicios.`);

  const datos = cargarDatosLocales(ejercicios);
  const sinTraduccion = ejercicios.filter((e) => !datos.nombresEs[e.id]);
  if (sinTraduccion.length > 0) {
    console.warn(
      `Aviso: ${sinTraduccion.length} ejercicios sin nombre en español (quedan en inglés): ` +
        sinTraduccion.slice(0, 5).map((e) => e.id).join(", "),
    );
  }

  let erroresImagenes = 0;
  if (!opciones["sin-imagenes"]) {
    console.log("Subiendo imágenes (las que ya están se saltean)…");
    erroresImagenes = await subirImagenes(ejercicios);
  }

  await insertarFilas(entrenadorId, ejercicios, datos);

  if (erroresImagenes > 0) {
    console.warn("Algunas imágenes fallaron: volvé a correr el seed para reintentarlas.");
    process.exitCode = 1;
  }
  console.log("Listo.");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
