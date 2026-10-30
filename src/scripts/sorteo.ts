import { Wheel } from "./wheel";
import { DrawError, fetchDraw, fetchWinner, type DrawResult } from "./api";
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
const resetBtn = byId<HTMLButtonElement>("resetBtn");
const statusEl = byId("drawStatus");
const confirmBox = byId("confirmBox");
const confirmText = byId("confirmText");
const confirmYes = byId<HTMLButtonElement>("confirmYes");
const confirmNo = byId<HTMLButtonElement>("confirmNo");
const banner = byId("winnerBanner");
const dialog = byId<HTMLDialogElement>("winnerDialog");
const sheet = byId("winnerSheet");
const retryBtn = byId<HTMLButtonElement>("retryBtn");
const closeBtn = byId<HTMLButtonElement>("closeBtn");
const celebration = createCelebration(byId<HTMLCanvasElement>("confetti"), reduce);

const wheels = Array.from(document.querySelectorAll<HTMLElement>("[data-wheel]")).map(
  (el, i) => new Wheel(el, WHEEL_SPEEDS[i], reduce),
);
const remeasure = () => wheels.forEach((w) => { w.measure(); w.reset(); });
window.addEventListener("resize", () => wheels.forEach((w) => w.measure()));
document.fonts?.ready.then(() => { if (!results.length && !busy) remeasure(); });

// rows[i] corresponde al intento i+1 (el tablero los muestra con el ganador arriba)
const rows = [1, 2, 3].map((a) => {
  const row = document.querySelector<HTMLElement>(`#board [data-attempt="${a}"]`);
  if (!row) throw new Error(`Fila del intento ${a} no encontrada`);
  return row;
});

let attempt = 1;
let results: string[] = [];
let busy = false;
let finalNumber: string | null = null;
// Cada giro/consulta pertenece a una generación; reiniciar la incrementa y descarta lo pendiente
let spinGen = 0;
let lookupGen = 0;
let drawCtrl: AbortController | null = null;
let lookupCtrl: AbortController | null = null;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function setStatus(text: string, error = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("is-error", error);
}

function updateUI() {
  spinBtn.disabled = busy || attempt > 3;
  spinBtn.setAttribute("aria-busy", String(busy));
  spinBtn.textContent = busy ? "Sorteando…" : attempt > 3 ? "Sorteo finalizado" : `Girar · intento ${attempt} de 3`;
  resetBtn.disabled = busy;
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

// ---------- Giro ----------

async function spin() {
  if (busy || attempt > 3) return;
  busy = true;
  const gen = ++spinGen;
  const current = attempt;
  confirmBox.hidden = true;
  setStatus(`Girando el intento ${current} de 3…`);
  updateUI();

  // Respuesta inmediata: los rodillos giran mientras el servidor sortea
  wheels.forEach((w) => w.spin());
  drawCtrl?.abort();
  const ctrl = new AbortController();
  drawCtrl = ctrl;

  let res: DrawResult;
  try {
    [res] = await Promise.all([fetchDraw(ctrl.signal), wait(reduce.matches ? 600 : MIN_SPIN_MS)]);
  } catch (err) {
    if (gen !== spinGen || ctrl.signal.aborted) return;
    wheels.forEach((w) => w.reset());
    busy = false;
    updateUI();
    const msg = err instanceof DrawError ? err.message : "No se pudo completar el sorteo.";
    setStatus(`${msg} El intento ${current} sigue disponible; pulse Girar para reintentar.`, true);
    return;
  }
  if (gen !== spinGen) return;

  const targets = [Number(res.serie), res.centena, res.decena, res.unidad];
  await Promise.all(
    wheels.map((w, i) =>
      wait(reduce.matches ? i * 120 : i * STOP_STAGGER_MS).then(() => (gen === spinGen ? w.stopAt(targets[i]) : undefined)),
    ),
  );
  if (gen !== spinGen) return;

  const isFinal = current === 3;
  if (isFinal) wheels.forEach((w) => w.setWin(true));
  results.push(res.numero);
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
    if (gen === spinGen) openWinner(res.numero);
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
    (spinBtn.disabled ? resetBtn : spinBtn).focus();
  };
  if (reduce.matches) return done();
  sheet.classList.add("is-closing");
  sheet.addEventListener("animationend", done, { once: true });
  setTimeout(done, 400);
}

// ---------- Reiniciar ----------

function doReset() {
  spinGen++;
  lookupGen++;
  drawCtrl?.abort();
  lookupCtrl?.abort();
  celebration.stop();
  if (dialog.open) dialog.close();
  busy = false;
  attempt = 1;
  results = [];
  finalNumber = null;
  wheels.forEach((w) => w.reset());
  confirmBox.hidden = true;
  banner.hidden = true;
  showState("loading");
  setStatus("Sorteo reiniciado. Listo para el intento 1 de 3.");
  updateUI();
  spinBtn.focus();
}

resetBtn.addEventListener("click", () => {
  if (busy) return;
  if (!results.length) return doReset();
  confirmText.textContent =
    results.length === 1
      ? "¿Borrar el número sorteado? No se puede deshacer."
      : `¿Borrar los ${results.length} números sorteados? No se puede deshacer.`;
  confirmBox.hidden = false;
  confirmNo.focus();
});
confirmYes.addEventListener("click", doReset);
confirmNo.addEventListener("click", () => {
  confirmBox.hidden = true;
  resetBtn.focus();
});

spinBtn.addEventListener("click", spin);
closeBtn.addEventListener("click", closeWinner);
retryBtn.addEventListener("click", runLookup);
byId("reopenBtn").addEventListener("click", showDialog);
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  closeWinner();
});
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) closeWinner();
});

updateUI();
