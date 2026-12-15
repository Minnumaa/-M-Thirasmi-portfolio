import { defineConfig } from 'vite';
// base './' lets the build work at the site root and under github.io/<repo>/
export default defineConfig({ base: '/-M-Thirasmi-portfolio/', server: { port: 5173 }, build: { chunkSizeWarningLimit: 1500 } });
