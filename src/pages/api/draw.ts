import type { APIRoute } from "astro";
import { consumirCupo, desglosar, json } from "../../lib/sorteo";
import { SinAcciones, SorteoFinalizado, sortearAccion } from "../../lib/db";

export const prerender = false;

// Protección CSRF propia. No se usa `url.host`: sin `security.allowedDomains` Astro lo fija
// en localhost. Se compara contra el Host real, que una página de otro sitio no puede cambiar.
function mismoOrigen(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite) return fetchSite === "same-origin";
  const origin = request.headers.get("origin");
  if (!origin) return true; // clientes sin navegador (ya autenticados por Basic auth)
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}

export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!mismoOrigen(request)) {
    return json({ error: "Origen no permitido" }, 403);
  }

  if (!consumirCupo()) {
    return json({ error: "Demasiados sorteos, espere un momento" }, 429, { "Retry-After": "60" });
  }

  let ip = "desconocida";
  try {
    ip = clientAddress;
  } catch {}

  try {
    // Se elige una acción real de NUMEROS_RIFA y queda registrada en SORTEO_RESULTADOS
    const { numero, intento, total, posicion } = await sortearAccion(ip);
    console.info(
      `[SORTEO] ${new Date().toISOString()} intento=${intento} numero=${numero} posicion=${posicion} de ${total} ip=${ip}`,
    );
    return json({ ...desglosar(numero), intento, participantes: total });
  } catch (err) {
    if (err instanceof SorteoFinalizado) return json({ error: "El sorteo ya finalizó", codigo: "finalizado" }, 409);
    if (err instanceof SinAcciones) return json({ error: "No quedan acciones disponibles", codigo: "sin_acciones" }, 409);
    console.error("Error al generar sorteo:", err);
    return json({ error: "Error al generar el sorteo" }, 500);
  }
};

export const ALL: APIRoute = () =>
  json({ error: "Metodo no permitido" }, 405, { Allow: "POST" });
