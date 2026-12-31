/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/splitinvoice/',
  plugins: [react()],
  test: { environment: 'jsdom' },
});
