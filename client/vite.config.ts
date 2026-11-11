import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const SERVER = process.env.SKETCHROOM_SERVER ?? 'http://localhost:1234';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // The client always talks to same-origin /collab; in dev Vite forwards it to the Node server.
      '/collab': { target: SERVER, ws: true },
    },
  },
});
