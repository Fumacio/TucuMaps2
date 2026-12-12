// PostgreSQL devuelve BIGINT y NUMERIC como texto: se pasan a número para el mapa.
const aNumeros = (fila) => ({ ...fila, id: Number(fila.id), lat: Number(fila.lat), lng: Number(fila.lng) });

// Un usuario como { id, nombre } para el panel, o null si no hay (o si borró su cuenta, RF-24).
const persona = (id, nombre) => (id === null ? null : { id: Number(id), nombre });

// Trae una página de una lista y cuántas filas hay en total. Devuelve { filas, total }.
// - sql: la consulta con sus filtros ($1, $2…), sin ORDER BY ni LIMIT.
// - parametros: los valores de esos filtros, en orden.
// - orden: texto fijo escrito en el código (ej. 'creado_en DESC, id DESC'), nunca algo del usuario.
// El total sale de la misma consulta (count(*) OVER) para que coincida con la página. Si la
// página vino vacía (ej. pidieron la 9 y hay 3), no hay fila de donde leerlo y se cuenta aparte.
// LIMIT y OFFSET van después de los filtros: si hay 2 filtros, son $3 y $4.
async function paginar(db, { sql, parametros = [], orden, pagina, porPagina }) {
  const n = parametros.length;
  const { rows } = await db.query(
    `SELECT lista.*, count(*) OVER ()::int AS total FROM (${sql}) lista
     ORDER BY ${orden} LIMIT $${n + 1} OFFSET $${n + 2}`,
    [...parametros, porPagina, (pagina - 1) * porPagina],
  );
  if (rows.length === 0) {
    const conteo = await db.query(`SELECT count(*)::int AS total FROM (${sql}) lista`, parametros);
    return { filas: [], total: conteo.rows[0].total };
  }
  const filas = rows.map(({ total, ...fila }) => fila); // eslint-disable-line no-unused-vars
  return { filas, total: rows[0].total };
}

module.exports = { aNumeros, persona, paginar };
