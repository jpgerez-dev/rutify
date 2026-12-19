import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { Fragment, type ReactNode } from "react";

import type { Parametros } from "@/modulos/rutinas/esquemas";

import type { DatosPdf } from "./datos";

/**
 * PDF de una rutina (A4). Helvetica (estándar del PDF): no se embebe ninguna
 * fuente, así el archivo queda liviano. Cubre los acentos, la ñ, «», – y ×.
 *
 * Cada día es un <Page> propio, así que arranca en una hoja nueva (el primero va
 * debajo del encabezado de la rutina). Las progresiones van en otro <Page> al
 * final. Las tarjetas no se cortan: si un día no entra en una hoja, sigue en la
 * próxima con el título "(cont.)".
 */

const COLOR = {
  primario: "#cb3a00",
  primarioSuave: "#fff2ea",
  texto: "#1c1c1c",
  tenue: "#6b6b6b",
  borde: "#e5e5e5",
  fondo: "#f6f6f6",
};

const s = StyleSheet.create({
  pagina: {
    paddingTop: 34,
    paddingBottom: 50,
    paddingHorizontal: 34,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: COLOR.texto,
  },
  // El interlineado va acá y no en la página: con lineHeight en <Page>, react-pdf
  // no dibuja los elementos fijos (el pie). Un lineHeight sin unidad se convierte a
  // puntos con el fontSize del MISMO estilo (si falta, usa 18) y se hereda así.
  contenido: { fontSize: 10, lineHeight: 1.35 },
  encabezado: { marginBottom: 18 },
  marca: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingBottom: 10,
    marginBottom: 14,
    borderBottomWidth: 2,
    borderBottomColor: COLOR.primario,
  },
  logo: { height: 40, maxWidth: 120, objectFit: "contain" },
  marcaNombre: { fontFamily: "Helvetica-Bold", fontSize: 13, lineHeight: 1.2 },
  contacto: { fontSize: 8.5, color: COLOR.tenue, marginTop: 1 },
  titulo: { fontFamily: "Helvetica-Bold", fontSize: 20, lineHeight: 1.15 },
  subtitulo: { fontSize: 10.5, color: COLOR.tenue, marginTop: 3 },
  para: { fontFamily: "Helvetica-Bold", color: COLOR.texto },
  caja: {
    marginTop: 10,
    padding: 9,
    borderRadius: 4,
    backgroundColor: COLOR.fondo,
  },
  cajaEtiqueta: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.5,
    color: COLOR.tenue,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  cierre: { marginTop: 20 },
  seccionEncabezado: {
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 4,
    backgroundColor: COLOR.primarioSuave,
    borderLeftWidth: 3,
    borderLeftColor: COLOR.primario,
    marginBottom: 2,
  },
  seccionTitulo: { fontFamily: "Helvetica-Bold", fontSize: 13, lineHeight: 1.2 },
  seccionDetalle: { fontSize: 9.5, color: COLOR.tenue, marginTop: 2 },
  diaVacio: { fontSize: 9.5, color: COLOR.tenue, marginTop: 6, marginLeft: 9 },
  ejercicio: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    paddingVertical: 8,
    borderBottomWidth: 0.75,
    borderBottomColor: COLOR.borde,
  },
  numero: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLOR.primario,
    color: "#ffffff",
    fontFamily: "Helvetica-Bold",
    fontSize: 9,
    textAlign: "center",
    paddingTop: 3.5,
    lineHeight: 1,
  },
  imagenes: { flexDirection: "row", gap: 4 },
  imagen: {
    width: 81,
    height: 54,
    objectFit: "cover",
    borderRadius: 3,
    borderWidth: 0.75,
    borderColor: COLOR.borde,
  },
  cuerpo: { flex: 1 },
  ejercicioNombre: { fontFamily: "Helvetica-Bold", fontSize: 11, lineHeight: 1.2 },
  parametros: { flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 5 },
  parametro: {
    flexDirection: "row",
    gap: 3,
    paddingVertical: 2.5,
    paddingHorizontal: 5,
    borderRadius: 3,
    backgroundColor: COLOR.fondo,
  },
  parametroEtiqueta: { fontSize: 8, color: COLOR.tenue },
  parametroValor: { fontSize: 8.5, fontFamily: "Helvetica-Bold" },
  notas: { fontSize: 9, color: COLOR.tenue, marginTop: 4, fontFamily: "Helvetica-Oblique" },
  progresion: {
    flexDirection: "row",
    gap: 10,
    paddingVertical: 5,
    borderBottomWidth: 0.75,
    borderBottomColor: COLOR.borde,
  },
  progresionSemana: { width: 62, fontFamily: "Helvetica-Bold" },
  pie: {
    position: "absolute",
    bottom: 22,
    left: 34,
    right: 34,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 6,
    borderTopWidth: 0.75,
    borderTopColor: COLOR.borde,
    fontSize: 8,
    color: COLOR.tenue,
  },
});

const ETIQUETAS: Record<Exclude<keyof Parametros, "notas">, string> = {
  series: "Series",
  repeticiones: "Reps",
  rir: "RIR",
  descanso: "Descanso",
  carga: "Carga",
  tecnica: "Técnica",
};

/** Las imágenes llegan ya achicadas como data URL (clave: path de Storage). */
export type ImagenesPdf = Map<string, string>;

type Dia = DatosPdf["dias"][number];
type EjercicioPdf = Dia["ejercicios"][number];
type Progresion = DatosPdf["progresiones"][number];

// -----------------------------------------------------------------------------
// Bloques que no se cortan
// -----------------------------------------------------------------------------

/**
 * Un bloque con wrap={false} más alto que la hoja no pasa a la siguiente: react-pdf
 * lo deja salirse por abajo y se pierde lo que queda afuera. Los textos libres
 * pueden ser largos (notas de 1000 caracteres, indicaciones de 2000, muchos
 * renglones cortos), así que un bloque que podría no entrar en una hoja se deja
 * cortar. Los renglones se cuentan a ojo, con pocos caracteres por renglón para
 * errar del lado seguro: 40 entran de sobra debajo del título "(cont.)".
 */
const RENGLONES_POR_BLOQUE = 40;

function renglones(texto: string | null | undefined, caracteresPorRenglon: number): number {
  if (!texto) return 0;
  return texto
    .split("\n")
    .reduce((total, linea) => total + Math.max(1, Math.ceil(linea.length / caracteresPorRenglon)), 0);
}

const renglonesEjercicio = (ejercicio: EjercicioPdf | undefined) => renglones(ejercicio?.notas, 60);
const renglonesSemana = (progresion: Progresion | undefined) =>
  renglones(progresion?.descripciones.join("\n"), 85);

// -----------------------------------------------------------------------------
// Título "(cont.)"
// -----------------------------------------------------------------------------

type PropsHoja = { pageNumber: number; subPageNumber?: number };

/**
 * Dice si una hoja continúa una sección (un día o las progresiones) que empezó en
 * una hoja anterior del mismo <Page>. react-pdf no informa dónde quedó cada
 * elemento, pero llama a los `render` en dos pasadas:
 * - Al calcular los cortes, solo con `pageNumber` (`subPageNumber` es undefined):
 *   el título se reserva desde la segunda hoja, así nunca se pisa con lo de abajo.
 * - En la pasada final, hoja por hoja y en el orden del árbol. El bloque que abre la
 *   sección anota en qué hoja quedó: no siempre es la primera, porque el día 1
 *   comparte hoja con el encabezado de la rutina y, si no entra, pasa a la
 *   siguiente. El título fijo va antes en el árbol, así que en esa hoja todavía no
 *   lo sabe y no se muestra (ahí está el título normal); aparece en las siguientes.
 */
function crearSeguimiento() {
  let primeraPagina: number | undefined;
  let hojaInicio: number | undefined;
  return {
    marcarInicio: ({ subPageNumber }: PropsHoja) => {
      if (subPageNumber !== undefined) hojaInicio = subPageNumber;
      return null;
    },
    esContinuacion: ({ pageNumber, subPageNumber }: PropsHoja) => {
      if (subPageNumber === undefined) {
        primeraPagina ??= pageNumber;
        return pageNumber > primeraPagina;
      }
      return hojaInicio !== undefined && subPageNumber > hojaInicio;
    },
  };
}

function TituloSeccion({
  titulo,
  detalle,
  continuacion = false,
}: {
  titulo: string;
  detalle?: string | null;
  continuacion?: boolean;
}) {
  return (
    <View style={s.seccionEncabezado}>
      <Text style={s.seccionTitulo}>{continuacion ? `${titulo} (cont.)` : titulo}</Text>
      {detalle ? <Text style={s.seccionDetalle}>{detalle}</Text> : null}
    </View>
  );
}

type Elemento = { nodo: ReactNode; renglones: number };

/**
 * Una sección con título. El título va pegado al primer elemento en un bloque que
 * no se corta, así nunca queda solo al pie de una hoja. Si la sección ocupa más de
 * una hoja, las siguientes lo repiten con "(cont.)". El texto de cierre, si va
 * acá, se pega al último elemento: solo en una hoja quedaría debajo de un "(cont.)"
 * sin nada.
 */
function Seccion({
  titulo,
  detalle,
  primero,
  resto,
  cierre,
}: {
  titulo: string;
  detalle?: string | null;
  primero: Elemento;
  resto: Elemento[];
  cierre?: Elemento | null;
}) {
  // Los `render` no son hooks: react-pdf los llama al paginar, fuera de React.
  const seguimiento = crearSeguimiento();
  const conCierre = (elemento: Elemento): Elemento => {
    if (!cierre) return elemento;
    const renglonesJuntos = elemento.renglones + cierre.renglones;
    return {
      nodo: (
        <View wrap={renglonesJuntos > RENGLONES_POR_BLOQUE}>
          {elemento.nodo}
          {cierre.nodo}
        </View>
      ),
      renglones: renglonesJuntos,
    };
  };
  const apertura = resto.length === 0 ? conCierre(primero) : primero;
  const siguientes = resto.map((elemento, i) => (i === resto.length - 1 ? conCierre(elemento) : elemento));

  return (
    <>
      <View
        fixed
        render={(hoja) =>
          seguimiento.esContinuacion(hoja) ? <TituloSeccion titulo={titulo} continuacion /> : null
        }
      />
      <View wrap={renglones(detalle, 95) + apertura.renglones > RENGLONES_POR_BLOQUE}>
        <View render={seguimiento.marcarInicio} />
        <TituloSeccion titulo={titulo} detalle={detalle} />
        {apertura.nodo}
      </View>
      {siguientes.map((elemento, i) => (
        <Fragment key={i}>{elemento.nodo}</Fragment>
      ))}
    </>
  );
}

// -----------------------------------------------------------------------------
// Partes del documento
// -----------------------------------------------------------------------------

function Pie({ texto }: { texto: string }) {
  return (
    <View style={s.pie} fixed>
      <Text>{texto}</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}

function EncabezadoRutina({ datos, logo }: { datos: DatosPdf; logo: string | undefined }) {
  const { rutina, marca } = datos;
  const hayMarca = Boolean(logo || marca.nombre || marca.contacto.length > 0);
  return (
    <View style={s.encabezado}>
      {hayMarca && (
        <View style={s.marca}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- Image de react-pdf no tiene alt */}
          {logo && <Image src={logo} style={s.logo} />}
          <View>
            {marca.nombre && <Text style={s.marcaNombre}>{marca.nombre}</Text>}
            {marca.contacto.length > 0 && (
              <Text style={s.contacto}>{marca.contacto.join("   ·   ")}</Text>
            )}
          </View>
        </View>
      )}

      <Text style={s.titulo}>{rutina.nombre}</Text>
      {(rutina.para || rutina.periodo) && (
        <Text style={s.subtitulo}>
          {rutina.para && <Text style={s.para}>{rutina.para}</Text>}
          {rutina.para && rutina.periodo && "   ·   "}
          {rutina.periodo}
        </Text>
      )}

      {rutina.objetivo && (
        <View style={s.caja}>
          <Text style={s.cajaEtiqueta}>Objetivo</Text>
          <Text>{rutina.objetivo}</Text>
        </View>
      )}
      {rutina.notas && (
        <View style={s.caja}>
          <Text style={s.cajaEtiqueta}>Indicaciones generales</Text>
          <Text>{rutina.notas}</Text>
        </View>
      )}
    </View>
  );
}

function Ejercicio({
  numero,
  ejercicio,
  imagenes,
}: {
  numero: number;
  ejercicio: EjercicioPdf;
  imagenes: ImagenesPdf;
}) {
  const fuentes = ejercicio.imagenes
    .map((img) => imagenes.get(`${img.bucket}/${img.path}`))
    .filter((src): src is string => Boolean(src));
  const parametros = (Object.keys(ETIQUETAS) as (keyof typeof ETIQUETAS)[])
    .map((campo) => [ETIQUETAS[campo], ejercicio[campo]] as const)
    .filter((par): par is readonly [string, string] => Boolean(par[1]));

  return (
    <View style={s.ejercicio} wrap={renglonesEjercicio(ejercicio) > RENGLONES_POR_BLOQUE}>
      <Text style={s.numero}>{numero}</Text>
      {fuentes.length > 0 && (
        <View style={s.imagenes}>
          {fuentes.map((src, i) => (
            // eslint-disable-next-line jsx-a11y/alt-text -- Image de react-pdf no tiene alt
            <Image key={i} src={src} style={s.imagen} />
          ))}
        </View>
      )}
      <View style={s.cuerpo}>
        <Text style={s.ejercicioNombre}>{ejercicio.nombre}</Text>
        {parametros.length > 0 && (
          <View style={s.parametros}>
            {parametros.map(([etiqueta, valor]) => (
              <View key={etiqueta} style={s.parametro}>
                <Text style={s.parametroEtiqueta}>{etiqueta}</Text>
                <Text style={s.parametroValor}>{valor}</Text>
              </View>
            ))}
          </View>
        )}
        {ejercicio.notas && <Text style={s.notas}>{ejercicio.notas}</Text>}
      </View>
    </View>
  );
}

function Semana({ progresion }: { progresion: Progresion }) {
  return (
    <View style={s.progresion} wrap={renglonesSemana(progresion) > RENGLONES_POR_BLOQUE}>
      <Text style={s.progresionSemana}>Semana {progresion.semana}</Text>
      <View style={s.cuerpo}>
        {progresion.descripciones.map((d, j) => (
          <Text key={j}>{d}</Text>
        ))}
      </View>
    </View>
  );
}

/** Texto de cierre de Ajustes: va al final del documento. */
function Cierre({ texto }: { texto: string }) {
  return (
    <View style={[s.caja, s.cierre]} wrap={false}>
      <Text>{texto}</Text>
    </View>
  );
}

/** Una hoja (o más) con el pie; el contenido va en la View con el interlineado. */
function Hoja({ pie, children }: { pie: string; children: ReactNode }) {
  return (
    <Page size="A4" style={s.pagina}>
      <Pie texto={pie} />
      <View style={s.contenido}>{children}</View>
    </Page>
  );
}

export function DocumentoRutina({ datos, imagenes }: { datos: DatosPdf; imagenes: ImagenesPdf }) {
  const { rutina, marca, dias, progresiones } = datos;
  const logo = marca.logo ? imagenes.get(`${marca.logo.bucket}/${marca.logo.path}`) : undefined;
  const pie = [rutina.nombre, rutina.para].filter(Boolean).join(" · ");
  const encabezado = <EncabezadoRutina datos={datos} logo={logo} />;
  const cierre: Elemento | null = marca.textoPie
    ? { nodo: <Cierre texto={marca.textoPie} />, renglones: renglones(marca.textoPie, 95) }
    : null;
  const semanas = progresiones.map(
    (p): Elemento => ({ nodo: <Semana progresion={p} />, renglones: renglonesSemana(p) }),
  );
  const [primeraSemana, ...otrasSemanas] = semanas;

  return (
    <Document
      title={pie}
      author={marca.nombre ?? undefined}
      subject="Rutina de entrenamiento"
      creator="Rutify"
      producer="Rutify"
      language="es-AR"
    >
      {dias.length === 0 && (
        <Hoja pie={pie}>
          {encabezado}
          {!primeraSemana && cierre?.nodo}
        </Hoja>
      )}

      {dias.map((dia, i) => {
        const [primero, ...resto] = dia.ejercicios.map(
          (ejercicio, j): Elemento => ({
            nodo: <Ejercicio numero={j + 1} ejercicio={ejercicio} imagenes={imagenes} />,
            renglones: renglonesEjercicio(ejercicio),
          }),
        );
        return (
          <Hoja key={i} pie={pie}>
            {i === 0 && encabezado}
            <Seccion
              titulo={dia.nombre}
              detalle={dia.indicaciones}
              primero={primero ?? { nodo: <Text style={s.diaVacio}>Sin ejercicios.</Text>, renglones: 1 }}
              resto={resto}
              cierre={i === dias.length - 1 && !primeraSemana ? cierre : null}
            />
          </Hoja>
        );
      })}

      {primeraSemana && (
        <Hoja pie={pie}>
          <Seccion titulo="Progresión semanal" primero={primeraSemana} resto={otrasSemanas} cierre={cierre} />
        </Hoja>
      )}
    </Document>
  );
}
