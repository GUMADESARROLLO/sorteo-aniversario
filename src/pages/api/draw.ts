import type { APIRoute } from "astro";
import { consumirCupo, json, sortear } from "../../lib/sorteo";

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

export const POST: APIRoute = ({ request, clientAddress }) => {
  if (!mismoOrigen(request)) {
    return json({ error: "Origen no permitido" }, 403);
  }

  if (!consumirCupo()) {
    return json({ error: "Demasiados sorteos, espere un momento" }, 429, { "Retry-After": "60" });
  }

  try {
    const sorteo = sortear();
    let ip = "desconocida";
    try {
      ip = clientAddress;
    } catch {}
    console.info(`[SORTEO] ${new Date().toISOString()} numero=${sorteo.numero} ip=${ip}`);
    return json(sorteo);
  } catch (err) {
    console.error("Error al generar sorteo:", err);
    return json({ error: "Error al generar el sorteo" }, 500);
  }
};

export const ALL: APIRoute = () =>
  json({ error: "Metodo no permitido" }, 405, { Allow: "POST" });
