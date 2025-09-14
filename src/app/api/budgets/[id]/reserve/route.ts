// src/app/api/budgets/[id]/reserve/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { StockMovementType } from '@prisma/client';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const budgetId = params.id;

  // 1. Validar que el presupuesto exista y no esté confirmado/bloqueado
  const budget = await db.budget.findUnique({
    where: { id: budgetId },
    select: { id: true, locked: true },
  });

  if (!budget) {
    return NextResponse.json({ message: `Presupuesto con ID ${budgetId} no encontrado.` }, { status: 404 });
  }

  if (budget.locked) {
    return NextResponse.json({ message: 'No se puede reservar stock de un presupuesto que ya está confirmado.' }, { status: 400 });
  }

  // 2. Iniciar transacción para procesar las reservas
  try {
    const { reservedCount, errors } = await db.$transaction(async (tx) => {
      const budgetWithItems = await tx.budget.findUnique({
        where: { id: budgetId },
        include: {
          items: {
            where: { productId: { not: null } },
            include: {
              product: {
                include: {
                  inventory: true,
                },
              },
            },
          },
        },
      });

      if (!budgetWithItems) {
        throw new Error("Presupuesto no encontrado durante la transacción.");
      }

      let reservedCount = 0;
      const errors: { itemId: string; productId: string; message: string }[] = [];

      for (const item of budgetWithItems.items) {
        if (!item.product) continue;

        const stockActual = item.product.inventory?.quantity ?? 0;

        if (stockActual >= item.qty) {
          // Hay stock suficiente, proceder con la reserva
          
          // TODO: En un modelo más avanzado, en lugar de restar de `quantity`,
          // se debería sumar a una nueva columna `committed` en la tabla `Inventory`.
          // `quantity` representaría el stock físico total, y el disponible sería `quantity - committed`.
          await tx.inventory.update({
            where: { productId: item.productId! },
            data: {
              quantity: {
                decrement: item.qty,
              },
            },
          });

          await tx.stockMovement.create({
            data: {
              productId: item.productId!,
              quantity: -item.qty, // Negativo porque es una salida
              type: StockMovementType.OUT_RESERVED,
              description: `Reserva para presupuesto #${budget.id.substring(0, 8)}`,
            },
          });
          reservedCount++;
        } else {
          // No hay stock suficiente, registrar el error
          errors.push({
            itemId: item.id,
            productId: item.productId!,
            message: `Stock insuficiente para ${item.product.name}. Requerido: ${item.qty}, Disponible: ${stockActual}`,
          });
        }
      }
      return { reservedCount, errors };
    });

    return NextResponse.json({
      message: `Proceso de reserva completado. ${reservedCount} ítems reservados.`,
      reservedCount,
      errors,
    });

  } catch (error) {
    console.error(`Error al reservar stock para el presupuesto ${budgetId}:`, error);
    return NextResponse.json({ message: "Ocurrió un error interno al procesar la reserva." }, { status: 500 });
  }
}
