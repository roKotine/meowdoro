import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base: './' makes the built site work from any sub-path,
// e.g. https://<username>.github.io/meowdoro/
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
