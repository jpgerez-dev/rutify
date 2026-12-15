/**
 * Etiquetas en español de las claves que usa la tabla `ejercicios`.
 * Las claves son las de free-exercise-db (en inglés) y se guardan tal cual en
 * la base; los ejercicios propios usan las mismas claves.
 */

/** Ordenados por zona del cuerpo (así se muestran en filtros y formularios). */
export const MUSCULOS = [
  "chest",
  "shoulders",
  "triceps",
  "biceps",
  "forearms",
  "lats",
  "middle back",
  "lower back",
  "traps",
  "neck",
  "abdominals",
  "quadriceps",
  "hamstrings",
  "glutes",
  "calves",
  "adductors",
  "abductors",
] as const;
export type Musculo = (typeof MUSCULOS)[number];

export const ETIQUETAS_MUSCULO: Record<Musculo, string> = {
  chest: "Pecho",
  shoulders: "Hombros",
  triceps: "Tríceps",
  biceps: "Bíceps",
  forearms: "Antebrazos",
  lats: "Dorsales",
  "middle back": "Espalda media",
  "lower back": "Zona lumbar",
  traps: "Trapecios",
  neck: "Cuello",
  abdominals: "Abdominales",
  quadriceps: "Cuádriceps",
  hamstrings: "Isquiotibiales",
  glutes: "Glúteos",
  calves: "Gemelos",
  adductors: "Aductores",
  abductors: "Abductores",
};

export const EQUIPAMIENTOS = [
  "barbell",
  "dumbbell",
  "e-z curl bar",
  "cable",
  "machine",
  "kettlebells",
  "body only",
  "bands",
  "medicine ball",
  "exercise ball",
  "foam roll",
  "other",
] as const;
export type Equipamiento = (typeof EQUIPAMIENTOS)[number];

export const ETIQUETAS_EQUIPAMIENTO: Record<Equipamiento, string> = {
  barbell: "Barra",
  dumbbell: "Mancuernas",
  "e-z curl bar": "Barra W",
  cable: "Polea",
  machine: "Máquina",
  kettlebells: "Kettlebell",
  "body only": "Peso corporal",
  bands: "Bandas elásticas",
  "medicine ball": "Balón medicinal",
  "exercise ball": "Pelota suiza",
  "foam roll": "Rodillo de espuma",
  other: "Otro",
};

export const CATEGORIAS = [
  "strength",
  "stretching",
  "plyometrics",
  "cardio",
  "powerlifting",
  "olympic weightlifting",
  "strongman",
] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const ETIQUETAS_CATEGORIA: Record<Categoria, string> = {
  strength: "Fuerza",
  stretching: "Estiramiento",
  plyometrics: "Pliometría",
  cardio: "Cardio",
  powerlifting: "Powerlifting",
  "olympic weightlifting": "Halterofilia",
  strongman: "Strongman",
};

export const NIVELES_EJERCICIO = ["beginner", "intermediate", "expert"] as const;
export type NivelEjercicio = (typeof NIVELES_EJERCICIO)[number];

export const ETIQUETAS_NIVEL_EJERCICIO: Record<NivelEjercicio, string> = {
  beginner: "Principiante",
  intermediate: "Intermedio",
  expert: "Avanzado",
};

export const MECANICAS = ["compound", "isolation"] as const;
export type Mecanica = (typeof MECANICAS)[number];

export const ETIQUETAS_MECANICA: Record<Mecanica, string> = {
  compound: "Multiarticular",
  isolation: "Monoarticular",
};

function crearEtiquetador<K extends string>(etiquetas: Record<K, string>) {
  return (clave: string | null | undefined): string | null =>
    clave && Object.hasOwn(etiquetas, clave) ? etiquetas[clave as K] : (clave ?? null);
}

/** Devuelven la etiqueta en español, la clave cruda si no se conoce, o null. */
export const etiquetaMusculo = crearEtiquetador(ETIQUETAS_MUSCULO);
export const etiquetaEquipamiento = crearEtiquetador(ETIQUETAS_EQUIPAMIENTO);
export const etiquetaCategoria = crearEtiquetador(ETIQUETAS_CATEGORIA);
export const etiquetaNivelEjercicio = crearEtiquetador(ETIQUETAS_NIVEL_EJERCICIO);
export const etiquetaMecanica = crearEtiquetador(ETIQUETAS_MECANICA);
