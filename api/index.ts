import 'dotenv/config'
import { desc, eq, like, or } from 'drizzle-orm'
import { db, tursoClient } from './db/client'
import { addresses, shipmentEvents, shipments, users } from './db/schema'
import { json, readJson, startApiServer } from './server'

type NewShipment = { origin: string; destination: string; recipient: string; packageType: string; weight: number; pickupDate: string; deliveryMethod: string }
const user = async () => (await db.select().from(users).limit(1))[0]
const handler = async (request: Request) => {
  const url = new URL(request.url); const path = url.pathname
  if (path === '/api/health') { await tursoClient.execute('select 1'); return json({ ok: true, database: true, appName: process.env.DIBOT_APP_NAME ?? 'Envia' }) }
  if (path === '/api/shipments' && request.method === 'GET') { const q = url.searchParams.get('q'); const rows = await db.select().from(shipments).where(q ? or(like(shipments.trackingCode, `%${q}%`), like(shipments.destination, `%${q}%`)) : undefined).orderBy(desc(shipments.createdAt)); return json(rows) }
  if (path === '/api/shipments' && request.method === 'POST') { const body = await readJson<NewShipment>(request); const owner = await user(); if (!owner) return json({ error: 'No user' }, { status: 400 }); const trackingCode = `ENV-${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`; const cost = body.deliveryMethod === 'Envío express' ? 8.9 : 4.9; const [created] = await db.insert(shipments).values({ ...body, userId: owner.id, trackingCode, weight: Number(body.weight), status: 'created', eta: 'En 2–3 días laborables', cost, createdAt: new Date().toISOString() }).returning(); await db.insert(shipmentEvents).values({ shipmentId: created.id, status: 'created', title: 'Envío creado', detail: 'Solicitud confirmada', happenedAt: 'Ahora' }); return json(created, { status: 201 }) }
  const match = path.match(/^\/api\/shipments\/(\d+)(?:\/(events))?$/)
  if (match) { const id = Number(match[1]); if (match[2]) return json(await db.select().from(shipmentEvents).where(eq(shipmentEvents.shipmentId, id)).orderBy(shipmentEvents.id)); if (request.method === 'GET') { const row = (await db.select().from(shipments).where(eq(shipments.id, id)))[0]; return row ? json(row) : json({ error: 'Not found' }, { status: 404 }) } if (request.method === 'PATCH') { const body = await readJson<{ status?: string }>(request); const [row] = await db.update(shipments).set(body).where(eq(shipments.id, id)).returning(); return json(row) } if (request.method === 'DELETE') { await db.delete(shipmentEvents).where(eq(shipmentEvents.shipmentId, id)); await db.delete(shipments).where(eq(shipments.id, id)); return json({ ok: true }) } }
  if (path === '/api/addresses') return json(await db.select().from(addresses).orderBy(desc(addresses.isDefault)))
  return json({ error: 'Not found' }, { status: 404 })
}
startApiServer(handler)
