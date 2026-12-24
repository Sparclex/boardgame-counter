// Liefert einen Build wie Netlify aus: mit den Headern und Weiterleitungen aus netlify.toml.
// `vite preview` kennt beides nicht, deshalb fielen dort z. B. CSP-Verstösse nicht auf.
import { readFile } from 'node:fs/promises'
import http from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'
import { parse } from 'smol-toml'

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
}

const matches = (pattern, path) => (pattern.endsWith('/*') ? path.startsWith(pattern.slice(0, -1)) : path === pattern)

/** `getRoot` wird je Anfrage gelesen; Tests spielen so ein Update ein. */
export async function startServer(getRoot, port = 0) {
  const { headers = [], redirects = [] } = parse(
    await readFile(resolve(import.meta.dirname, '../netlify.toml'), 'utf8'),
  )
  const server = http.createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname))
    const load = (file) =>
      readFile(join(getRoot(), file)).then(
        (body) => ({ file, body }),
        () => null,
      )
    const rewrite = redirects.find((rule) => rule.status === 200 && matches(rule.from, path))
    const found = (await load(path === '/' ? '/index.html' : path)) ?? (rewrite && (await load(rewrite.to)))
    for (const rule of headers.filter((rule) => matches(rule.for, path))) {
      for (const [name, value] of Object.entries(rule.values)) response.setHeader(name, value)
    }
    if (!found) return response.writeHead(404).end('Nicht gefunden')
    // Netlify lässt den Browser ohne eigene Regel immer nachfragen.
    if (!response.hasHeader('Cache-Control')) response.setHeader('Cache-Control', 'public, max-age=0, must-revalidate')
    response.setHeader('Content-Type', TYPES[extname(found.file)] ?? 'application/octet-stream')
    response.end(found.body)
  })
  await new Promise((done) => server.listen(port, done))
  return server
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 4173)
  await startServer(() => resolve('dist'), port)
  console.log(`dist/ mit den Regeln aus netlify.toml auf Port ${port}`)
}
