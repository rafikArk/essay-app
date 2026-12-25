import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';

// The dev server needs a WebSocket, so it runs without the CSP (research R8).
const removeCspInDev: Plugin = {
  name: 'remove-csp-in-dev',
  apply: 'serve',
  transformIndexHtml: (html) =>
    html.replace(/\s*<meta\s+http-equiv="Content-Security-Policy"[^>]*>/, ''),
};

export default defineConfig({
  plugins: [svelte(), removeCspInDev],
});
