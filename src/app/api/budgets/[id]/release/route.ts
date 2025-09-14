// src/app/api/budgets/[id]/release/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { StockMovementType } from '@prisma/client';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const budgetId = params.id;

  // 1. Validar que el presupuesto exista
  const budget = await db.budget.findUnique({
    where: { id: budgetId },
    include: {
      items: {
        where: { productId: { not: null } },
      },
    },
  });

  if (!budget) {
    return NextResponse.json({ message: `Presupuesto con ID ${budgetId} no encontrado.` }, { status: 404 });
  }

  if (budget.items.length === 0) {
    return NextResponse.json({ releasedCount: 0, message: "El presupuesto no tiene ítems con productos para liberar." });
  }

  // 2. Iniciar transacción para procesar la liberación
  try {
    const releasedCount = await db.$transaction(async (tx) => {
      let count = 0;
      for (const item of budget.items) {
        // TODO: En un modelo más avanzado con una columna `committed`, esta operación
        // debería restar de `committed` en lugar de sumar a `quantity`.
        // La lógica actual asume que `quantity` fue previamente decrementado.
        await tx.inventory.update({
          where: { productId: item.productId! },
          data: {
            quantity: {
              increment: item.qty,
            },
          },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId!,
            quantity: item.qty, // Positivo porque es una entrada/liberación
            type: StockMovementType.RELEASED,
            description: `Liberación de reserva del presupuesto #${budget.id.substring(0, 8)}`,
          },
        });
        count++;
      }
      return count;
    });

    return NextResponse.json({
      message: `Se liberó el stock de ${releasedCount} ítems.`,
      releasedCount,
    });

  } catch (error) {
    console.error(`Error al liberar stock para el presupuesto ${budgetId}:`, error);
    // Este error puede ocurrir si un producto del presupuesto ya no tiene registro de inventario.
    // Se podría hacer más robusto con un `upsert` si fuera necesario.
    return NextResponse.json({ message: "Ocurrió un error interno al procesar la liberación." }, { status: 500 });
  }
}
