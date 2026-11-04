import type { APIRoute } from "astro";
import { buscarGanador, esGanadorRegistrado } from "../../lib/db";
import { NUMERO_REGEX, json } from "../../lib/sorteo";

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const numero = url.searchParams.get("numero");

  if (!numero || !NUMERO_REGEX.test(numero)) {
    return json({ error: "Parametro numero invalido" }, 400);
  }

  try {
    // Solo se revelan los datos del ganador registrado (evita enumerar clientes)
    if (!(await esGanadorRegistrado(numero))) {
      return json({ error: "Numero no premiado" }, 403);
    }
    return json(await buscarGanador(numero));
  } catch (err) {
    console.error("DB error:", err);
    return json({ error: "Error de base de datos" }, 500);
  }
};
