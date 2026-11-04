import { Wheel } from "./wheel";
import { DrawError, fetchDraw, fetchEstado, fetchWinner, type DrawResult } from "./api";
import { createCelebration } from "./celebration";

const MIN_SPIN_MS = 1500;
const STOP_STAGGER_MS = 420;
const WHEEL_SPEEDS = [26, 17, 19, 21]; // ítems por segundo: serie, centena, decena, unidad
const ROLES = ["Primer eliminado", "Segundo eliminado", "Ganador"];

const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Elemento #${id} no encontrado`);
  return el as T;
}

const spinBtn = byId<HTMLButtonElement>("spinBtn");
const statusEl = byId("drawStatus");
const participantesEl = byId("participantes");
const banner = byId("winnerBanner");
const reopenBtn = byId<HTMLButtonElement>("reopenBtn");
const dialog = byId<HTMLDialogElement>("winnerDialog");
const sheet = byId("winnerSheet");
const retryBtn = byId<HTMLButtonElement>("retryBtn");
const closeBtn = byId<HTMLButtonElement>("closeBtn");
const celebration = createCelebration(byId<HTMLCanvasElement>("confetti"), reduce);

const wheels = Array.from(document.querySelectorAll<HTMLElement>("[data-wheel]")).map(
  (el, i) => new Wheel(el, WHEEL_SPEEDS[i], reduce),
);
const remeasure = () => wheels.forEach((w) => w.measure());
window.addEventListener("resize", remeasure);
document.fonts?.ready.then(remeasure);

// rows[i] corresponde al intento i+1 (el tablero los muestra con el ganador arriba)
const rows = [1, 2, 3].map((a) => {
  const row = document.querySelector<HTMLElement>(`#board [data-attempt="${a}"]`);
  if (!row) throw new Error(`Fila del intento ${a} no encontrada`);
  return row;
});

// La rifa se realiza una sola vez: el servidor registra cada intento y decide cuál sigue
let attempt = 1;
const results: (string | undefined)[] = [];
let busy = false;
let loading = true;
let finalNumber: string | null = null;
let lookupGen = 0;
let lookupCtrl: AbortController | null = null;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const digits = (numero: string) => [Number(numero.slice(0, 2)), Number(numero[2]), Number(numero[3]), Number(numero[4])];

function setStatus(text: string, error = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("is-error", error);
}

function setParticipantes(n: number) {
  participantesEl.textContent = `Participan ${n.toLocaleString("es-NI")} ${n === 1 ? "acción" : "acciones"}`;
  participantesEl.hidden = false;
}

function updateUI() {
  spinBtn.disabled = loading || busy || attempt > 3;
  spinBtn.setAttribute("aria-busy", String(busy || loading));
  spinBtn.textContent = loading
    ? "Cargando…"
    : busy
      ? "Sorteando…"
      : attempt > 3
        ? "Sorteo finalizado"
        : `Girar · intento ${attempt} de 3`;
  rows.forEach((row, i) => {
    const n = results[i];
    row.classList.toggle("is-done", !!n && i < 2);
    row.classList.toggle("is-win", !!n && i === 2);
    row.classList.toggle("is-current", !n && i === attempt - 1);
    row.querySelector(".row-num")!.textContent = n ?? "—";
    row.querySelector(".row-state")!.textContent = n
      ? i < 2 ? "Eliminado" : "Ganador"
      : i === attempt - 1 ? (busy ? "Girando" : "Siguiente") : "Pendiente";
  });
}

// ---------- Estado inicial (también restaura la pantalla si se recarga la página) ----------

async function restore() {
  loading = true;
  updateUI();
  try {
    const estado = await fetchEstado();
    setParticipantes(estado.participantes);
    results.length = 0;
    for (const r of estado.resultados) results[r.intento - 1] = r.numero;
    attempt = estado.resultados.reduce((max, r) => Math.max(max, r.intento), 0) + 1;

    const ultimo = estado.resultados.at(-1);
    if (ultimo) await Promise.all(wheels.map((w, i) => w.stopAt(digits(ultimo.numero)[i])));

    if (estado.ganador) {
      wheels.forEach((w) => w.setWin(true));
      finalNumber = estado.ganador;
      byId("winNum").textContent = byId("wbNum").textContent = estado.ganador;
      banner.hidden = false;
      setStatus(`Sorteo finalizado. Número ganador: ${estado.ganador}.`);
      runLookup();
    } else if (ultimo) {
      setStatus(`Sorteo en curso: intento ${ultimo.intento} de 3 registrado. Continúe con el intento ${attempt}.`);
    } else {
      setStatus("Listo para el intento 1 de 3.");
    }
  } catch {
    setStatus("No se pudo cargar el estado del sorteo desde la base de datos. Recargue la página para reintentar.", true);
  } finally {
    loading = false;
    updateUI();
  }
}

// ---------- Giro ----------

async function spin() {
  if (loading || busy || attempt > 3) return;
  busy = true;
  setStatus(`Girando el intento ${attempt} de 3…`);
  updateUI();

  // Respuesta inmediata: los rodillos giran mientras el servidor sortea
  wheels.forEach((w) => w.spin());
  const ctrl = new AbortController();

  let res: DrawResult;
  try {
    [res] = await Promise.all([fetchDraw(ctrl.signal), wait(reduce.matches ? 600 : MIN_SPIN_MS)]);
  } catch (err) {
    // Los rodillos vuelven al último número registrado (o al reposo si aún no hay ninguno)
    const previo = results[attempt - 2];
    wheels.forEach((w, i) => (previo ? w.stopAt(digits(previo)[i]) : w.reset()));
    busy = false;
    if (err instanceof DrawError && err.finalizado) {
      // Otra pestaña o equipo completó la rifa: se muestra lo registrado en el servidor
      await restore();
      setStatus(err.message, true);
      return;
    }
    updateUI();
    const msg = err instanceof DrawError ? err.message : "No se pudo completar el sorteo.";
    setStatus(`${msg} El intento ${attempt} sigue disponible; pulse Girar para reintentar.`, true);
    return;
  }

  const current = res.intento;
  const targets = digits(res.numero);
  await Promise.all(
    wheels.map((w, i) => wait(reduce.matches ? i * 120 : i * STOP_STAGGER_MS).then(() => w.stopAt(targets[i]))),
  );

  const isFinal = current === 3;
  if (isFinal) wheels.forEach((w) => w.setWin(true));
  if (current === 1) setParticipantes(res.participantes);
  results[current - 1] = res.numero;
  const row = rows[current - 1];
  row.classList.remove("is-new");
  void row.offsetWidth; // reinicia la animación de la fila
  row.classList.add("is-new");
  setStatus(`Intento ${current}: número ${res.numero}. ${ROLES[current - 1]}.`);
  attempt = current + 1;
  busy = false;
  updateUI();

  if (isFinal) {
    finalNumber = res.numero;
    await wait(reduce.matches ? 200 : 700);
    openWinner(res.numero);
  }
}

// ---------- Ganador: anuncio + etiqueta permanente ----------

type LookupState = "loading" | "found" | "none" | "error";

// El estado se pinta en el anuncio y en la etiqueta a la vez
function showState(state: LookupState) {
  for (const prefix of ["win", "wb"]) {
    byId(`${prefix}Loading`).hidden = state !== "loading";
    byId(`${prefix}Found`).hidden = state !== "found";
    byId(`${prefix}None`).hidden = state !== "none";
    byId(`${prefix}Error`).hidden = state !== "error";
  }
  retryBtn.hidden = state !== "error";
}

async function runLookup() {
  if (!finalNumber) return;
  const lg = ++lookupGen;
  lookupCtrl?.abort();
  const ctrl = new AbortController();
  lookupCtrl = ctrl;
  showState("loading");
  try {
    const { cliente, nombre, direccion, factura } = await fetchWinner(finalNumber, ctrl.signal);
    if (lg !== lookupGen) return;
    if (!cliente && !factura) {
      showState("none");
      return;
    }
    // Si el cliente no está en Softland se muestra al menos su código
    const fill = (key: string, value: string) => {
      byId(`win${key}`).textContent = value;
      byId(`wb${key}`).textContent = value;
    };
    fill("Cliente", nombre ?? cliente ?? "—");
    fill("Codigo", cliente ? `Código ${cliente}` : "");
    fill("Direccion", direccion ?? "Sin dirección registrada");
    fill("Factura", factura ?? "Sin factura registrada");
    showState("found");
    if (dialog.open) celebration.launch();
  } catch {
    if (lg !== lookupGen || ctrl.signal.aborted) return;
    showState("error");
    if (dialog.open) retryBtn.focus();
  }
}

function showDialog() {
  sheet.classList.remove("is-closing");
  if (!dialog.open) dialog.showModal();
  (retryBtn.hidden ? closeBtn : retryBtn).focus();
}

function openWinner(numero: string) {
  byId("winNum").textContent = byId("wbNum").textContent = numero;
  banner.hidden = false;
  showDialog();
  runLookup();
}

// Cerrar el anuncio no cancela la consulta: la etiqueta termina de llenarse igual
function closeWinner() {
  if (!dialog.open || sheet.classList.contains("is-closing")) return;
  celebration.stop();
  const done = () => {
    if (!dialog.open) return;
    dialog.close();
    sheet.classList.remove("is-closing");
    (spinBtn.disabled ? reopenBtn : spinBtn).focus();
  };
  if (reduce.matches) return done();
  sheet.classList.add("is-closing");
  sheet.addEventListener("animationend", done, { once: true });
  setTimeout(done, 400);
}

spinBtn.addEventListener("click", spin);
closeBtn.addEventListener("click", closeWinner);
retryBtn.addEventListener("click", runLookup);
reopenBtn.addEventListener("click", showDialog);
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  closeWinner();
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) closeWinner();
});

restore();
