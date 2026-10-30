import { randomInt } from "node:crypto";

export const NUMERO_REGEX = /^(0[1-9]|[1-5][0-9]|60)[0-9]{3}$/;

const MAX_SORTEADOS = 50;
const VIGENCIA_MS = 6 * 60 * 60 * 1000;
const MAX_SORTEOS_POR_MINUTO = 20;

// Numeros generados por el servidor: numero -> marca de tiempo (orden de insercion)
const sorteados = new Map<string, number>();
// Marcas de tiempo de los sorteos del ultimo minuto (limite global)
const sorteosRecientes: number[] = [];

export interface Sorteo {
  numero: string;
  serie: string;
  centena: number;
  decena: number;
  unidad: number;
}

function limpiarVencidos(ahora: number) {
  for (const [numero, ts] of sorteados) {
    if (ahora - ts > VIGENCIA_MS) sorteados.delete(numero);
  }
}

/** Devuelve false si se supero el limite de sorteos por minuto. */
export function consumirCupo(): boolean {
  const ahora = Date.now();
  while (sorteosRecientes.length && ahora - sorteosRecientes[0] > 60_000) {
    sorteosRecientes.shift();
  }
  if (sorteosRecientes.length >= MAX_SORTEOS_POR_MINUTO) return false;
  sorteosRecientes.push(ahora);
  return true;
}

export function sortear(): Sorteo {
  const serie = String(randomInt(1, 61)).padStart(2, "0");
  const centena = randomInt(0, 10);
  const decena = randomInt(0, 10);
  const unidad = randomInt(0, 10);
  const numero = `${serie}${centena}${decena}${unidad}`;

  const ahora = Date.now();
  limpiarVencidos(ahora);
  sorteados.delete(numero);
  sorteados.set(numero, ahora);
  while (sorteados.size > MAX_SORTEADOS) {
    const masAntiguo = sorteados.keys().next().value;
    if (masAntiguo === undefined) break;
    sorteados.delete(masAntiguo);
  }

  return { numero, serie, centena, decena, unidad };
}

export function fueSorteado(numero: string): boolean {
  const ts = sorteados.get(numero);
  if (ts === undefined) return false;
  if (Date.now() - ts > VIGENCIA_MS) {
    sorteados.delete(numero);
    return false;
  }
  return true;
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}
