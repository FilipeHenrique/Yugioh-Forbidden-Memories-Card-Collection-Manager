import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    // Em dev, /api vai para o servidor local (npm run server), que fala com o Mongo.
    // API_TARGET permite apontar para outra instância (ex.: uma com STORAGE_DRIVER=memory).
    proxy: { "/api": process.env.API_TARGET ?? "http://127.0.0.1:8787" },
  },
});
