// Rodillo del odómetro animado con requestAnimationFrame: interrumpible y con traspaso de
// velocidad al frenar (el giro no "salta" al pasar de girar a detenerse).
export class Wheel {
  readonly el: HTMLElement;
  private readonly strip: HTMLElement;
  private readonly n: number;
  private readonly min: number;
  private readonly speed: number;
  private readonly reduce: MediaQueryList;
  private p = 0; // posición en "ítems" (fraccionaria mientras gira)
  private raf = 0;
  private mode: "idle" | "spin" | "stop" = "idle";
  private itemH = 0;
  private viewH = 0;

  constructor(el: HTMLElement, speed: number, reduce: MediaQueryList) {
    this.el = el;
    this.speed = speed;
    this.reduce = reduce;
    const strip = el.querySelector<HTMLElement>(".strip");
    if (!strip) throw new Error("Rodillo sin tira de valores");
    this.strip = strip;
    this.n = strip.children.length / 3;
    this.min = Number(el.dataset.min ?? 0);
    this.measure();
  }

  /** Vuelve a medir (cambio de tamaño o fuentes cargadas) y redibuja en la misma posición. */
  measure() {
    this.itemH = (this.strip.firstElementChild as HTMLElement).getBoundingClientRect().height;
    this.viewH = this.el.clientHeight;
    this.render();
  }

  private render() {
    const pm = ((this.p % this.n) + this.n) % this.n;
    // La tira trae 3 copias: se lee siempre la del medio para que haya vecinos arriba y abajo
    const y = (this.viewH - this.itemH) / 2 - (this.n + pm) * this.itemH;
    this.strip.style.transform = `translate3d(0, ${y}px, 0)`;
  }

  private cancel() {
    cancelAnimationFrame(this.raf);
    this.mode = "idle";
    this.el.classList.remove("is-spinning");
  }

  /** Vuelve al estado de reposo (valor mínimo, atenuado). */
  reset() {
    this.cancel();
    this.p = 0;
    this.el.classList.remove("is-win");
    this.el.classList.add("is-idle");
    this.render();
  }

  setWin(win: boolean) {
    this.el.classList.toggle("is-win", win);
  }

  spin() {
    this.cancel();
    this.el.classList.remove("is-idle", "is-win");
    if (this.reduce.matches) {
      this.el.classList.add("is-idle");
      return;
    }
    this.mode = "spin";
    this.el.classList.add("is-spinning");
    let last = performance.now();
    const step = (now: number) => {
      if (this.mode !== "spin") return;
      this.p += (this.speed * (now - last)) / 1000;
      last = now;
      this.render();
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  /** Frena sobre `value` y resuelve cuando el rodillo queda quieto. */
  stopAt(value: number): Promise<void> {
    const index = value - this.min;
    return new Promise((resolve) => {
      if (this.reduce.matches || this.mode !== "spin") {
        this.cancel();
        this.p = index;
        this.el.classList.remove("is-idle");
        this.render();
        resolve();
        return;
      }
      cancelAnimationFrame(this.raf);
      this.mode = "stop";
      const n = this.n;
      const pm = ((this.p % n) + n) % n;
      let dist = (((index - pm) % n) + n) % n;
      if (dist < Math.min(n, 8)) dist += n;
      // easeOutCubic arranca con pendiente 3: T = 3·dist/v conserva la velocidad del giro al frenar
      const duration = Math.min(1.9, Math.max(0.9, (3 * dist) / this.speed)) * 1000;
      const p0 = this.p;
      const t0 = performance.now();
      const step = (now: number) => {
        if (this.mode !== "stop") return resolve();
        const t = Math.min(1, (now - t0) / duration);
        this.p = p0 + dist * (1 - Math.pow(1 - t, 3));
        if (t > 0.55) this.el.classList.remove("is-spinning");
        this.render();
        if (t < 1) {
          this.raf = requestAnimationFrame(step);
        } else {
          this.p = index;
          this.mode = "idle";
          this.render();
          resolve();
        }
      };
      this.raf = requestAnimationFrame(step);
    });
  }
}
