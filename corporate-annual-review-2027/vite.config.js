import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5193,
    strictPort: false,
    host: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});

