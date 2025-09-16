import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log(`Start seeding ...`)

  // Limpiar datos anteriores para evitar duplicados
  await prisma.category.deleteMany()
  await prisma.settings.deleteMany()

  // Insertar la configuración inicial
  const settings = await prisma.settings.create({
    data: {
      iva: 16,
      bcv: 40,
    },
  })

  // Insertar la categoría por defecto
  const defaultCategory = await prisma.category.create({
    data: {
      name: 'General',
    },
  })

  console.log(`Seeding finished.`)
  console.log({ settings, defaultCategory })
}

main()
  .catch(async (e) => {
    console.error(e)
    await prisma.$disconnect()
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })