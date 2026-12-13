import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import jsonServer from 'json-server'
import { copyFileSync, existsSync } from 'node:fs'

function notesApi(server) {
  if (!existsSync('db.json')) copyFileSync('db.seed.json', 'db.json')
  const router = jsonServer.router('db.json')
  const app = jsonServer.create()
  app.use(jsonServer.bodyParser, router)
  server.middlewares.use('/api', app)
}

export default defineConfig({
  plugins: [vue(), {
    name: 'notes-api',
    configureServer: notesApi,
    configurePreviewServer: notesApi
  }],
  server: { host: '127.0.0.1', port: 4195, watch: { ignored: ['**/db.json'] } },
  preview: { host: '127.0.0.1', port: 4295 }
})
