import type { APIRoute } from "astro";
import { buscarGanador } from "../../lib/db";
import { NUMERO_REGEX, fueSorteado, json } from "../../lib/sorteo";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const numero = url.searchParams.get("numero");

  if (!numero || !NUMERO_REGEX.test(numero)) {
    return json({ error: "Parametro numero invalido" }, 400);
  }

  // Solo se consultan numeros generados por el servidor (evita enumerar la tabla)
  if (!fueSorteado(numero)) {
    return json({ error: "Numero no sorteado" }, 403);
  }

  try {
    return json(await buscarGanador(numero));
  } catch (err) {
    console.error("DB error:", err);
    return json({ error: "Error de base de datos" }, 500);
  }
};
