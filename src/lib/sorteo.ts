export const NUMERO_REGEX = /^(0[1-9]|[1-5][0-9]|60)[0-9]{3}$/;

const MAX_SORTEOS_POR_MINUTO = 20;

// Marcas de tiempo de los sorteos del ultimo minuto (limite global)
const sorteosRecientes: number[] = [];

export interface Sorteo {
  numero: string;
  serie: string;
  centena: number;
  decena: number;
  unidad: number;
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

/** Separa un número de acción (SSCDU) en los dígitos que muestran los rodillos. */
export function desglosar(numero: string): Sorteo {
  return {
    numero,
    serie: numero.slice(0, 2),
    centena: Number(numero[2]),
    decena: Number(numero[3]),
    unidad: Number(numero[4]),
  };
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
