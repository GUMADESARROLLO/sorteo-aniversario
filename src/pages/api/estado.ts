import type { APIRoute } from "astro";
import { obtenerEstado } from "../../lib/db";
import { json } from "../../lib/sorteo";

export const prerender = false;

// Estado de la rifa: participantes y números ya sorteados (restaura la pantalla al recargar)
export const GET: APIRoute = async () => {
  try {
    return json(await obtenerEstado());
  } catch (err) {
    console.error("DB error:", err);
    return json({ error: "Error de base de datos" }, 500);
  }
};
