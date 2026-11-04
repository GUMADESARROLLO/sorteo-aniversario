import sql from "mssql";
import { randomInt } from "node:crypto";
import {
  DB_SQL_HOST,
  DB_SQL_PORT,
  DB_SQL_DATABASE,
  DB_SQL_USERNAME,
  DB_SQL_PASSWORD,
  DB_SQL_ENCRYPT,
  DB_SQL_TRUST_CERT,
} from "astro:env/server";
import { NUMERO_REGEX } from "./sorteo";

const config: sql.config = {
  server: DB_SQL_HOST,
  port: DB_SQL_PORT,
  database: DB_SQL_DATABASE,
  user: DB_SQL_USERNAME,
  password: DB_SQL_PASSWORD,
  connectionTimeout: 10_000,
  requestTimeout: 10_000,
  pool: { max: 10, min: 0, idleTimeoutMillis: 30_000 },
  options: {
    encrypt: DB_SQL_ENCRYPT,
    trustServerCertificate: DB_SQL_TRUST_CERT,
  },
};

// Pool unico compartido por todas las peticiones; se reintenta si la conexion falla
let poolPromise: Promise<sql.ConnectionPool> | null = null;

export function getPool(): Promise<sql.ConnectionPool> {
  if (!poolPromise) {
    const pool = new sql.ConnectionPool(config);
    pool.on("error", (err) => {
      console.error("Error en el pool de SQL Server:", err);
      poolPromise = null;
    });
    poolPromise = pool.connect().catch((err) => {
      poolPromise = null;
      throw err;
    });
  }
  return poolPromise;
}

export const MAX_INTENTOS = 3;

/** Ya se registraron los 3 intentos: la rifa se realiza una única vez. */
export class SorteoFinalizado extends Error {}
/** No quedan acciones asignadas que puedan participar. */
export class SinAcciones extends Error {}

// Acciones que participan: asignadas (USADO = 1), no premiadas y aún no sorteadas en esta rifa
const DISPONIBLES = `
  FROM PRODUCCION.dbo.NUMEROS_RIFA T0
  WHERE T0.USADO = 1
    AND ISNULL(T0.PREMIADO, 0) = 0
    AND NOT EXISTS (SELECT 1 FROM PRODUCCION.dbo.SORTEO_RESULTADOS S WHERE S.NUMERO = T0.NUMERO)
`;

const normalizarNumero = (v: unknown) => String(v ?? "").trim().padStart(5, "0");

export interface AccionSorteada {
  numero: string;
  intento: number;
  total: number;
  posicion: number;
}

/**
 * Sortea una acción entre las disponibles y la registra, todo en una transacción.
 * El bloqueo sobre SORTEO_RESULTADOS serializa los giros: dos clics simultáneos
 * no pueden registrar el mismo intento.
 */
export async function sortearAccion(ip: string): Promise<AccionSorteada> {
  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    const hechos = await new sql.Request(tx).query(
      "SELECT COUNT(*) AS N FROM PRODUCCION.dbo.SORTEO_RESULTADOS WITH (UPDLOCK, HOLDLOCK)",
    );
    const intento = Number(hechos.recordset[0].N) + 1;
    if (intento > MAX_INTENTOS) throw new SorteoFinalizado();

    const conteo = await new sql.Request(tx).query(`SELECT COUNT(*) AS N ${DISPONIBLES}`);
    const total = Number(conteo.recordset[0].N);
    if (total === 0) throw new SinAcciones();

    // Aleatoriedad criptográfica en el servidor; la posición queda registrada para auditoría
    const posicion = randomInt(total);
    const fila = await new sql.Request(tx)
      .input("posicion", sql.Int, posicion)
      .query(`SELECT T0.NUMERO ${DISPONIBLES} ORDER BY T0.NUMERO OFFSET @posicion ROWS FETCH NEXT 1 ROWS ONLY`);
    const numero = normalizarNumero(fila.recordset[0]?.NUMERO);
    if (!NUMERO_REGEX.test(numero)) {
      throw new Error(`NUMEROS_RIFA tiene un número con formato inválido: "${numero}"`);
    }

    const ganador = intento === MAX_INTENTOS;
    await new sql.Request(tx)
      .input("intento", sql.TinyInt, intento)
      .input("numero", sql.VarChar(5), numero)
      .input("resultado", sql.VarChar(10), ganador ? "GANADOR" : "ELIMINADO")
      .input("total", sql.Int, total)
      .input("posicion", sql.Int, posicion)
      .input("ip", sql.VarChar(64), ip.slice(0, 64))
      .query(`
        INSERT INTO PRODUCCION.dbo.SORTEO_RESULTADOS (INTENTO, NUMERO, RESULTADO, TOTAL_PARTICIPANTES, POSICION, IP)
        VALUES (@intento, @numero, @resultado, @total, @posicion, @ip)
      `);

    if (ganador) {
      await new sql.Request(tx)
        .input("numero", sql.VarChar(5), numero)
        .query("UPDATE PRODUCCION.dbo.NUMEROS_RIFA SET PREMIADO = 1, FECHA_PREMIO = GETDATE() WHERE NUMERO = @numero");
    }

    await tx.commit();
    return { numero, intento, total, posicion };
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  }
}

export interface EstadoSorteo {
  participantes: number;
  resultados: { intento: number; numero: string }[];
  ganador: string | null;
}

/** Estado de la rifa para restaurar la pantalla (p. ej., tras recargar la página). */
export async function obtenerEstado(): Promise<EstadoSorteo> {
  const pool = await getPool();
  const res = await pool
    .request()
    .query("SELECT INTENTO, NUMERO, RESULTADO, TOTAL_PARTICIPANTES FROM PRODUCCION.dbo.SORTEO_RESULTADOS ORDER BY INTENTO");
  const filas = res.recordset;

  // Una vez iniciada la rifa se informa el total con el que arrancó (queda fijo)
  let participantes: number;
  if (filas.length) {
    participantes = Number(filas[0].TOTAL_PARTICIPANTES);
  } else {
    const conteo = await pool.request().query(`SELECT COUNT(*) AS N ${DISPONIBLES}`);
    participantes = Number(conteo.recordset[0].N);
  }

  const ganador = filas.find((f) => f.RESULTADO === "GANADOR");
  return {
    participantes,
    resultados: filas.map((f) => ({ intento: Number(f.INTENTO), numero: normalizarNumero(f.NUMERO) })),
    ganador: ganador ? normalizarNumero(ganador.NUMERO) : null,
  };
}

export async function esGanadorRegistrado(numero: string): Promise<boolean> {
  const pool = await getPool();
  const res = await pool
    .request()
    .input("numero", sql.VarChar(5), numero)
    .query("SELECT 1 AS OK FROM PRODUCCION.dbo.SORTEO_RESULTADOS WHERE NUMERO = @numero AND RESULTADO = 'GANADOR'");
  return res.recordset.length > 0;
}

export interface Ganador {
  cliente: string | null; // código del cliente
  nombre: string | null;
  direccion: string | null;
  factura: string | null;
}

// Softland suele rellenar con espacios; vacío se trata como dato ausente
const texto = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : v == null ? null : String(v);

export async function buscarGanador(numero: string): Promise<Ganador> {
  const pool = await getPool();
  // LEFT JOIN: el número sigue apareciendo aunque el cliente no exista en Softland
  const result = await pool
    .request()
    .input("numero", sql.VarChar(5), numero)
    .query(`
      SELECT T0.CLIENTE, T1.NOMBRE, T1.DIRECCION, T0.FACTURA
      FROM PRODUCCION.dbo.NUMEROS_RIFA T0
      LEFT JOIN Softland.umk.CLIENTE T1 ON T1.CLIENTE = T0.CLIENTE
      WHERE T0.NUMERO = @numero
    `);

  const row = result.recordset[0];
  if (!row) return { cliente: null, nombre: null, direccion: null, factura: null };
  return {
    cliente: texto(row.CLIENTE),
    nombre: texto(row.NOMBRE),
    direccion: texto(row.DIRECCION),
    factura: texto(row.FACTURA),
  };
}
