// Cliente de la API del sorteo. El servidor elige cada acción; aquí solo se valida la forma.
export interface DrawResult {
  numero: string;
  serie: string;
  centena: number;
  decena: number;
  unidad: number;
  intento: number;
  participantes: number;
}

export interface Winner {
  cliente: string | null; // código del cliente
  nombre: string | null;
  direccion: string | null;
  factura: string | null;
}

export interface Estado {
  participantes: number;
  resultados: { intento: number; numero: string }[];
  ganador: string | null;
}

const NUMERO = /^(0[1-9]|[1-5][0-9]|60)[0-9]{3}$/;

/** Error con un mensaje apto para mostrar al operador. `finalizado`: la rifa ya terminó. */
export class DrawError extends Error {
  constructor(message: string, readonly finalizado = false) {
    super(message);
  }
}

function isDigit(n: unknown): n is number {
  return Number.isInteger(n) && (n as number) >= 0 && (n as number) <= 9;
}

export async function fetchDraw(signal: AbortSignal): Promise<DrawResult> {
  let r: Response;
  try {
    r = await fetch("/api/draw", { method: "POST", headers: { Accept: "application/json" }, signal });
  } catch (err) {
    if (signal.aborted) throw err;
    throw new DrawError("Sin conexión con el servidor.");
  }
  if (!r.ok) {
    const body = (await r.json().catch(() => null)) as { codigo?: string } | null;
    if (r.status === 409 && body?.codigo === "finalizado") throw new DrawError("El sorteo ya finalizó.", true);
    if (r.status === 409) throw new DrawError("No quedan acciones disponibles para sortear.", true);
    if (r.status === 429) throw new DrawError("Demasiados intentos seguidos; espere unos segundos.");
    if (r.status === 401 || r.status === 403) throw new DrawError("El servidor rechazó la solicitud; recargue la página.");
    throw new DrawError("No se pudo conectar con la base de datos para sortear.");
  }
  const data = (await r.json().catch(() => null)) as Partial<DrawResult> | null;
  if (
    !data ||
    typeof data.serie !== "string" ||
    !/^\d{2}$/.test(data.serie) ||
    Number(data.serie) < 1 ||
    Number(data.serie) > 60 ||
    !isDigit(data.centena) ||
    !isDigit(data.decena) ||
    !isDigit(data.unidad) ||
    data.numero !== `${data.serie}${data.centena}${data.decena}${data.unidad}` ||
    !Number.isInteger(data.intento) ||
    (data.intento as number) < 1 ||
    (data.intento as number) > 3 ||
    !Number.isInteger(data.participantes)
  ) {
    throw new DrawError("Respuesta inválida del servidor.");
  }
  return data as DrawResult;
}

export async function fetchEstado(signal?: AbortSignal): Promise<Estado> {
  const r = await fetch("/api/estado", { headers: { Accept: "application/json" }, signal });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = (await r.json()) as Partial<Estado> | null;
  const resultadosOk =
    Array.isArray(data?.resultados) &&
    data.resultados.every(
      (x) => Number.isInteger(x?.intento) && x.intento >= 1 && x.intento <= 3 && typeof x.numero === "string" && NUMERO.test(x.numero),
    );
  if (!data || !Number.isInteger(data.participantes) || !resultadosOk) throw new Error("Respuesta inválida");
  const ganador = typeof data.ganador === "string" && NUMERO.test(data.ganador) ? data.ganador : null;
  return { participantes: data.participantes as number, resultados: data.resultados!, ganador };
}

export async function fetchWinner(numero: string, signal: AbortSignal): Promise<Winner> {
  const r = await fetch(`/api/winner?numero=${encodeURIComponent(numero)}`, {
    headers: { Accept: "application/json" },
    signal,
  });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = (await r.json()) as Record<keyof Winner, unknown> | null;
  const valid = (v: unknown) => v === undefined || v === null || typeof v === "string";
  if (!data || !(["cliente", "nombre", "direccion", "factura"] as const).every((k) => valid(data[k]))) {
    throw new Error("Respuesta inválida");
  }
  const s = (v: unknown) => (typeof v === "string" ? v : null);
  return { cliente: s(data.cliente), nombre: s(data.nombre), direccion: s(data.direccion), factura: s(data.factura) };
}
