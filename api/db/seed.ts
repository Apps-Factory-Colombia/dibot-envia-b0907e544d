import 'dotenv/config'
import { db } from './client'
import { addresses, deliveryQuotes, shipmentEvents, shipments, users } from './schema'
import { eq } from 'drizzle-orm'

const now = new Date().toISOString()
const seed = async () => {
  await db.insert(users).values({ name: 'Marina Torres', email: 'marina@envia.app', phone: '+34 612 440 218' }).onConflictDoNothing()
  const [user] = await db.select().from(users).where(eq(users.email, 'marina@envia.app')).limit(1)
  if (!user) throw new Error('Seed user unavailable')
  await db.insert(addresses).values([{ userId: user.id, label: 'Casa', street: 'Calle de Alcalá 42', city: 'Madrid', postalCode: '28014', isDefault: true }, { userId: user.id, label: 'Estudio', street: 'Calle San Vicente 8', city: 'Madrid', postalCode: '28029', isDefault: false }]).onConflictDoNothing()
  await db.insert(shipments).values({ userId: user.id, trackingCode: 'ENV-4829-1062', origin: 'Calle de Alcalá 42, Madrid', destination: 'Carrer de Mallorca 231, Barcelona', recipient: 'Lucía Gómez', packageType: 'Caja mediana', weight: 1.8, pickupDate: 'Hoy, 16:00–18:00', deliveryMethod: 'Envío express', status: 'in_transit', eta: 'Mañana antes de las 14:00', cost: 8.9, createdAt: now }).onConflictDoNothing()
  const [shipment] = await db.select().from(shipments).where(eq(shipments.trackingCode, 'ENV-4829-1062')).limit(1)
  if (shipment) {
    const existing = await db.select().from(shipmentEvents).where(eq(shipmentEvents.shipmentId, shipment.id))
    if (!existing.length) await db.insert(shipmentEvents).values([{ shipmentId: shipment.id, status: 'created', title: 'Envío creado', detail: 'Solicitud confirmada', happenedAt: 'Hoy, 09:12' }, { shipmentId: shipment.id, status: 'picked_up', title: 'Paquete recogido', detail: 'Por Ana · Punto de origen', happenedAt: 'Hoy, 11:40' }, { shipmentId: shipment.id, status: 'in_transit', title: 'En tránsito', detail: 'Centro logístico de Madrid', happenedAt: 'Hoy, 14:25' }, { shipmentId: shipment.id, status: 'out_for_delivery', title: 'En reparto', detail: 'Próximo paso', happenedAt: 'Pendiente' }])
    await db.insert(deliveryQuotes).values({ shipmentId: shipment.id, method: 'Envío express', amount: 8.9, eta: 'Mañana antes de las 14:00' }).onConflictDoNothing()
  }
}
seed().then(() => console.log('Seed complete')).catch((error) => { console.error(error); process.exit(1) })
