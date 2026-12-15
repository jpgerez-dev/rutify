/**
 * Seed de la biblioteca de ejercicios desde free-exercise-db (Unlicense).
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
 *
 * Usa la secret key (ignora RLS): es solo para correr en local, nunca en la app.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";

import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

import type { Database, TablesInsert } from "../src/types/database";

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
async function idsExternosExistentes(entrenadorId: string) {
  const existentes = new Map<string, string | null>();
  for (let desde = 0; ; desde += 1000) {
    const { data, error } = await supabase
      .from("ejercicios")
      .select("id_externo, nombre_es")
      .eq("entrenador_id", entrenadorId)
      .not("id_externo", "is", null)
      .order("id_externo")
      .range(desde, desde + 999);
    if (error) throw new Error(`No se pudieron leer los ejercicios: ${error.message}`);
    for (const fila of data) existentes.set(fila.id_externo!, fila.nombre_es);
    if (data.length < 1000) break;
  }
  return existentes;
}

async function insertarFilas(
  entrenadorId: string,
  ejercicios: EjercicioDataset[],
  nombresEs: Record<string, string>,
) {
  const existentes = await idsExternosExistentes(entrenadorId);

  // Todas las columnas en todas las filas: en un insert múltiple, las que
  // faltan en alguna fila llegan como NULL en vez de tomar el default.
  const nuevas: TablesInsert<"ejercicios">[] = ejercicios
    .filter((e) => !existentes.has(e.id))
    .map((e) => ({
      entrenador_id: entrenadorId,
      id_externo: e.id,
      nombre: e.name,
      nombre_es: nombresEs[e.id] ?? null,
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
    }));

  for (let i = 0; i < nuevas.length; i += LOTE_FILAS) {
    const { error } = await supabase
      .from("ejercicios")
      .upsert(nuevas.slice(i, i + LOTE_FILAS), {
        onConflict: "entrenador_id,id_externo",
        ignoreDuplicates: true,
      });
    if (error) throw new Error(`No se pudieron insertar ejercicios: ${error.message}`);
  }

  // Ejercicios cargados antes de tener la traducción: completar el nombre.
  const sinNombre = ejercicios.filter(
    (e) => existentes.has(e.id) && existentes.get(e.id) === null && nombresEs[e.id],
  );
  await enParalelo(sinNombre, CONCURRENCIA, async (e) => {
    const { error } = await supabase
      .from("ejercicios")
      .update({ nombre_es: nombresEs[e.id]! })
      .eq("entrenador_id", entrenadorId)
      .eq("id_externo", e.id)
      .is("nombre_es", null);
    if (error) throw new Error(`No se pudo actualizar ${e.id}: ${error.message}`);
  });

  console.log(
    `Ejercicios: ${nuevas.length} nuevos, ${existentes.size} ya estaban, ${sinNombre.length} nombres completados.`,
  );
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

  const nombresEs = JSON.parse(
    readFileSync(join(process.cwd(), "scripts", "datos", "nombres-es.json"), "utf8"),
  ) as Record<string, string>;
  const sinTraduccion = ejercicios.filter((e) => !nombresEs[e.id]);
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

  await insertarFilas(entrenadorId, ejercicios, nombresEs);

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
