import { Document, Image, Page, StyleSheet, Text, View } from "@react-pdf/renderer";

import type { Parametros } from "@/modulos/rutinas/esquemas";

import type { DatosPdf } from "./datos";

/**
 * PDF de una rutina (A4). Helvetica (estándar del PDF): no se embebe ninguna
 * fuente, así el archivo queda liviano. Cubre los acentos, la ñ, «», – y ×.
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
  dia: { marginTop: 18 },
  diaEncabezado: {
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 4,
    backgroundColor: COLOR.primarioSuave,
    borderLeftWidth: 3,
    borderLeftColor: COLOR.primario,
    marginBottom: 2,
  },
  diaNombre: { fontFamily: "Helvetica-Bold", fontSize: 13, lineHeight: 1.2 },
  diaIndicaciones: { fontSize: 9.5, color: COLOR.tenue, marginTop: 2 },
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
  seccionTitulo: {
    fontFamily: "Helvetica-Bold",
    fontSize: 13,
    lineHeight: 1.2,
    marginTop: 20,
    marginBottom: 4,
  },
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

function Ejercicio({
  numero,
  ejercicio,
  imagenes,
}: {
  numero: number;
  ejercicio: DatosPdf["dias"][number]["ejercicios"][number];
  imagenes: ImagenesPdf;
}) {
  const fuentes = ejercicio.imagenes
    .map((img) => imagenes.get(`${img.bucket}/${img.path}`))
    .filter((src): src is string => Boolean(src));
  const parametros = (Object.keys(ETIQUETAS) as (keyof typeof ETIQUETAS)[])
    .map((campo) => [ETIQUETAS[campo], ejercicio[campo]] as const)
    .filter((par): par is readonly [string, string] => Boolean(par[1]));

  return (
    <View style={s.ejercicio} wrap={false}>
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

function Dia({ dia, imagenes }: { dia: DatosPdf["dias"][number]; imagenes: ImagenesPdf }) {
  const [primero, ...resto] = dia.ejercicios;
  return (
    <View style={s.dia}>
      {/* El encabezado va pegado al primer ejercicio: nunca queda solo al pie de una página. */}
      <View wrap={false}>
        <View style={s.diaEncabezado}>
          <Text style={s.diaNombre}>{dia.nombre}</Text>
          {dia.indicaciones && <Text style={s.diaIndicaciones}>{dia.indicaciones}</Text>}
        </View>
        {primero ? (
          <Ejercicio numero={1} ejercicio={primero} imagenes={imagenes} />
        ) : (
          <Text style={s.diaVacio}>Sin ejercicios.</Text>
        )}
      </View>
      {resto.map((ejercicio, j) => (
        <Ejercicio key={j} numero={j + 2} ejercicio={ejercicio} imagenes={imagenes} />
      ))}
    </View>
  );
}

function Progresiones({ progresiones }: { progresiones: DatosPdf["progresiones"] }) {
  return (
    <View>
      {progresiones.map((p, i) => {
        const fila = (
          <View key={p.semana} style={s.progresion} wrap={false}>
            <Text style={s.progresionSemana}>Semana {p.semana}</Text>
            <View style={s.cuerpo}>
              {p.descripciones.map((d, j) => (
                <Text key={j}>{d}</Text>
              ))}
            </View>
          </View>
        );
        // El título va pegado a la primera semana.
        return i === 0 ? (
          <View key={p.semana} wrap={false}>
            <Text style={s.seccionTitulo}>Progresión semanal</Text>
            {fila}
          </View>
        ) : (
          fila
        );
      })}
    </View>
  );
}

export function DocumentoRutina({ datos, imagenes }: { datos: DatosPdf; imagenes: ImagenesPdf }) {
  const { rutina, marca } = datos;
  const logo = marca.logo ? imagenes.get(`${marca.logo.bucket}/${marca.logo.path}`) : undefined;
  const hayMarca = Boolean(logo || marca.nombre || marca.contacto.length > 0);
  const pie = [rutina.nombre, rutina.para].filter(Boolean).join(" · ");

  return (
    <Document
      title={pie}
      author={marca.nombre ?? undefined}
      subject="Rutina de entrenamiento"
      creator="Rutify"
      producer="Rutify"
      language="es-AR"
    >
      <Page size="A4" style={s.pagina}>
        {/* Pie de cada página. */}
        <View style={s.pie} fixed>
          <Text>{pie}</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>

        <View style={s.contenido}>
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

          {datos.dias.map((dia, i) => (
            <Dia key={i} dia={dia} imagenes={imagenes} />
          ))}

          {datos.progresiones.length > 0 && <Progresiones progresiones={datos.progresiones} />}

          {marca.textoPie && (
            <View style={[s.caja, { marginTop: 20 }]} wrap={false}>
              <Text>{marca.textoPie}</Text>
            </View>
          )}
        </View>
      </Page>
    </Document>
  );
}
