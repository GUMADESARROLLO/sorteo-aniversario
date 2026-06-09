import type { APIRoute } from "astro";
import sql from "mssql";

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  const url = new URL(request.url);
  const numero = url.searchParams.get("numero");

  if (!numero) {
    return new Response(JSON.stringify({ error: "Falta parametro numero" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const config = {
    user: import.meta.env.DB_SQL_USERNAME,
    password: import.meta.env.DB_SQL_PASSWORD,
    server: import.meta.env.DB_SQL_HOST,
    database: import.meta.env.DB_SQL_DATABASE,
    options: {
      encrypt: false,
      trustServerCertificate: true,
    },
  };

  try {
    await sql.connect(config);
    const result = await sql.query`
      SELECT CLIENTE, FACTURA
      FROM PRODUCCION.dbo.NUMEROS_RIFA
      WHERE NUMERO = ${numero}
    `;
    await sql.close();

    if (result.recordset.length === 0) {
      return new Response(
        JSON.stringify({ cliente: null, factura: null }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }
      );
    }

    const row = result.recordset[0];
    return new Response(
      JSON.stringify({ cliente: row.CLIENTE, factura: row.FACTURA }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("DB error:", err);
    return new Response(JSON.stringify({ error: "Error de base de datos" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
