import { defineConfig } from 'vite';

export default defineConfig({
  base: "/AI-chrome/",
  server: {
    port: 3000,
    open: true,
  },
  build: {
    target: 'esnext',
  },
});
