import { defineMiddleware } from "astro:middleware";
import { SORTEO_USER, SORTEO_PASSWORD } from "astro:env/server";
import { createHash, timingSafeEqual } from "node:crypto";

// NOTA: script-src 'self' debe verificarse contra el build; Astro puede incrustar
// scripts inline pequenos que requeririan un hash en la politica.
const CSP = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data:",
  "script-src 'self'",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": CSP,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
};

const hash = (valor: string) => createHash("sha256").update(valor, "utf8").digest();

function igual(a: string, b: string): boolean {
  return timingSafeEqual(hash(a), hash(b));
}

function credencialesValidas(header: string | null, user: string, password: string): boolean {
  if (!header?.startsWith("Basic ")) return false;
  let decodificado: string;
  try {
    decodificado = Buffer.from(header.slice(6), "base64").toString("utf8");
  } catch {
    return false;
  }
  const sep = decodificado.indexOf(":");
  if (sep < 0) return false;
  // Se evaluan ambas comparaciones siempre para no filtrar cual fallo
  const userOk = igual(decodificado.slice(0, sep), user);
  const passOk = igual(decodificado.slice(sep + 1), password);
  return userOk && passOk;
}

function conHeaders(response: Response): Response {
  try {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) response.headers.set(k, v);
    return response;
  } catch {
    // Headers inmutables: se clona la respuesta
    const copia = new Response(response.body, response);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) copia.headers.set(k, v);
    return copia;
  }
}

let avisoDev = false;

export const onRequest = defineMiddleware(async (context, next) => {
  if (!SORTEO_USER || !SORTEO_PASSWORD) {
    if (import.meta.env.PROD) {
      console.error(
        "SORTEO_USER y SORTEO_PASSWORD no estan configurados; el sitio queda bloqueado (503) hasta definirlos."
      );
      return conHeaders(
        new Response("Servicio no configurado", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
        })
      );
    }
    if (!avisoDev) {
      console.warn("SORTEO_USER/SORTEO_PASSWORD no definidos: autenticacion desactivada en desarrollo.");
      avisoDev = true;
    }
    return conHeaders(await next());
  }

  if (!credencialesValidas(context.request.headers.get("authorization"), SORTEO_USER, SORTEO_PASSWORD)) {
    return conHeaders(
      new Response("Autenticacion requerida", {
        status: 401,
        headers: {
          "WWW-Authenticate": 'Basic realm="Sorteo", charset="UTF-8"',
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      })
    );
  }

  return conHeaders(await next());
});
