/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_BASE: '/splitinvoice/' for GitHub Pages (set in the workflow), '/' for Vercel, Netlify and Cloudflare Pages.
const base = process.env.VITE_BASE || '/';

export default defineConfig({
  base,
  plugins: [react()],
  test: { environment: 'jsdom' },
});
