import { defineConfig, envField } from "astro/config";
import node from "@astrojs/node";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  // El chequeo de Astro solo cubre formularios y, sin allowedDomains, compara contra
  // localhost y rechaza los POST del navegador. /api/draw valida el origen por su cuenta.
  security: { checkOrigin: false },
  vite: {
    plugins: [tailwindcss()],
  },
  // Variables de entorno leidas en tiempo de ejecucion (nunca se incrustan en el build)
  env: {
    schema: {
      DB_SQL_HOST: envField.string({ context: "server", access: "secret" }),
      DB_SQL_PORT: envField.number({ context: "server", access: "secret", default: 1433 }),
      DB_SQL_DATABASE: envField.string({ context: "server", access: "secret" }),
      DB_SQL_USERNAME: envField.string({ context: "server", access: "secret" }),
      DB_SQL_PASSWORD: envField.string({ context: "server", access: "secret" }),
      DB_SQL_ENCRYPT: envField.boolean({ context: "server", access: "secret", default: true }),
      DB_SQL_TRUST_CERT: envField.boolean({ context: "server", access: "secret", default: false }),
      SORTEO_USER: envField.string({ context: "server", access: "secret", optional: true }),
      SORTEO_PASSWORD: envField.string({ context: "server", access: "secret", optional: true }),
    },
  },
});
