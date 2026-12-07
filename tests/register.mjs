// Test bootstrap: resolves the project's extensionless imports and provides an in-memory LocalStorage.
import { register } from 'node:module'
register('./loader.mjs', import.meta.url)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
// Optional persistence between processes (LS_FILE) so tests can simulate a page refresh.
const mem = new Map(process.env.LS_FILE && existsSync(process.env.LS_FILE) ? Object.entries(JSON.parse(readFileSync(process.env.LS_FILE, 'utf8'))) : [])
if (process.env.LS_FILE) process.on('exit', () => writeFileSync(process.env.LS_FILE, JSON.stringify(Object.fromEntries(mem))))
globalThis.window = globalThis
// Faithful LocalStorage stand-in: stored keys are enumerable own properties (Object.keys works), the API methods are not.
const store = {}
for (const [k, v] of mem) store[k] = v
const api = {
  getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); mem.set(k, String(v)) },
  removeItem: (k) => { delete store[k]; mem.delete(k) },
  clear: () => { for (const k of Object.keys(store)) { delete store[k]; mem.delete(k) } },
  key: (i) => Object.keys(store)[i] ?? null,
}
for (const [name, fn] of Object.entries(api)) Object.defineProperty(store, name, { value: fn, enumerable: false })
Object.defineProperty(store, 'length', { get: () => Object.keys(store).length, enumerable: false })
globalThis.localStorage = store
globalThis.dispatchEvent = () => true
globalThis.Event = class { constructor(t) { this.type = t } }
