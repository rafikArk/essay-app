import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [svelte()],
  test: {
    environment: 'jsdom',
    // Without this, a CSS import is empty, and the CSS scan reads nothing.
    css: true,
    include: ['src/**/*.test.ts'],
  },
});
