// src/app/api/budgets/[id]/confirm/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const budgetId = params.id;

  // 1. Validar que el presupuesto exista
  const budget = await db.budget.findUnique({
    where: { id: budgetId },
    select: { id: true, locked: true }, // Solo traer lo necesario para la validación inicial
  });

  if (!budget) {
    return NextResponse.json({ message: `Presupuesto con ID ${budgetId} no encontrado.` }, { status: 404 });
  }

  // 2. Manejar idempotencia: si ya está confirmado, devolver éxito sin hacer cambios.
  if (budget.locked) {
    return NextResponse.json({
      id: budget.id,
      locked: true,
      message: "already_locked",
    });
  }

  try {
    // 3. Iniciar una transacción para garantizar la atomicidad de la operación
    const confirmedBudget = await db.$transaction(async (tx) => {
      // 3.1. Obtener la configuración actual del sistema
      const settings = await tx.settings.findFirst();
      if (!settings) {
        // Si no hay configuración, es un error crítico del sistema.
        throw new Error("Configuración del sistema (Settings) no encontrada.");
      }

      // 3.2. Obtener los ítems del presupuesto para recalcular el total
      const budgetWithItems = await tx.budget.findUnique({
        where: { id: budgetId },
        include: {
          items: {
            select: {
              qty: true,
              unitPriceUSD: true,
            },
          },
        },
      });

      if (!budgetWithItems) {
        // Doble chequeo por si fue eliminado entre la primera lectura y la transacción
        throw new Error("Presupuesto no encontrado durante la transacción.");
      }

      // 3.3. Recalcular el total basado en los precios actuales de los ítems
      const totalUSD = budgetWithItems.items.reduce(
        (sum, item) => sum + item.qty * item.unitPriceUSD,
        0
      );

      // TODO: Al confirmar, se debería crear una "reserva" en el inventario.
      // Esto podría implicar crear registros en una tabla `StockReservation` o
      // decrementar una columna `availableQuantity` en la tabla `Inventory` para
      // cada `productId` en los `budgetWithItems.items`.

      // 3.4. Actualizar el presupuesto con los valores "congelados" y marcarlo como `locked`
      const updatedBudget = await tx.budget.update({
        where: { id: budgetId },
        data: {
          locked: true,
          vatPercentSnapshot: settings.vatPercent,
          rateSnapshot: settings.bcvRate,
          totalUSD: totalUSD,
        },
      });

      // TODO: Implementar un endpoint o lógica para "liberar" el presupuesto.
      // Esto revertiría la reserva de stock (si se implementó) y podría
      // establecer `locked = false` o mover el presupuesto a un estado `CANCELLED`.

      return updatedBudget;
    });

    // 4. Responder con los datos del presupuesto confirmado
    return NextResponse.json({
      id: confirmedBudget.id,
      locked: confirmedBudget.locked,
      vatPercentSnapshot: confirmedBudget.vatPercentSnapshot,
      rateSnapshot: confirmedBudget.rateSnapshot,
      totalUSD: confirmedBudget.totalUSD,
    });

  } catch (error) {
    console.error(`Error al confirmar el presupuesto ${budgetId}:`, error);
    // Usamos 500 para errores de servidor/transacción, 400 sería para un input inválido del cliente.
    return NextResponse.json({ message: "Ocurrió un error interno al confirmar el presupuesto." }, { status: 500 });
  }
}
