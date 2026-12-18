import { defineConfig } from 'vite'
const proxy = { '/api': 'http://127.0.0.1:8080' }
export default defineConfig({
  server: { host: '127.0.0.1', proxy, port: 5173, strictPort: true },
  preview: { proxy }
})
