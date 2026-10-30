import sql from "mssql";
import {
  DB_SQL_HOST,
  DB_SQL_PORT,
  DB_SQL_DATABASE,
  DB_SQL_USERNAME,
  DB_SQL_PASSWORD,
  DB_SQL_ENCRYPT,
  DB_SQL_TRUST_CERT,
} from "astro:env/server";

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
