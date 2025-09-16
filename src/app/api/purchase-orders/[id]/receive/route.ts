// src/app/api/purchase-orders/[id]/receive/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { PurchaseOrderStatus, StockMovementType } from '@prisma/client';

// Define los estados válidos desde los cuales se puede recibir una OC.
const RECEIVABLE_STATUSES: PurchaseOrderStatus[] = [
  PurchaseOrderStatus.SENT,
  PurchaseOrderStatus.ACCEPTED,
];

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const poId = params.id;

  // 1. Validar que la Orden de Compra exista
  const purchaseOrder = await db.purchaseOrder.findUnique({
    where: { id: poId },
    select: { id: true, status: true },
  });

  if (!purchaseOrder) {
    return NextResponse.json({ message: `Orden de Compra con ID ${poId} no encontrada.` }, { status: 404 });
  }

  // 2. Validar que el estado de la OC permita la recepción
  if (!RECEIVABLE_STATUSES.includes(purchaseOrder.status)) {
    return NextResponse.json(
      {
        message: `No se puede recibir una OC con estado '${purchaseOrder.status}'. Se requiere estado 'SENT' o 'ACCEPTED'.`,
      },
      { status: 400 }
    );
  }

  try {
    // 3. Iniciar una transacción para garantizar la atomicidad de la operación
    const { itemsUpdated, warnings } = await db.$transaction(async (tx) => {
      const poWithItems = await tx.purchaseOrder.findUnique({
        where: { id: poId },
        include: { items: true },
      });

      if (!poWithItems) {
        throw new Error("OC no encontrada durante la transacción.");
      }

      let itemsUpdated = 0;
      const warnings: { poItemId: string; message: string }[] = [];

      // 3.1. Procesar cada ítem de la OC
      for (const item of poWithItems.items) {
        if (item.productId) {
          // TODO: Integración con Reservas. Si estos materiales estaban reservados para un
          // presupuesto, al recibirlos se podría mover el stock a una categoría "comprometida"
          // en lugar de "disponible", o marcar la reserva como "satisfecha".

          // Crear el movimiento de stock de entrada
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              quantity: item.quantity,
              type: StockMovementType.IN,
              description: `Recepción de OC #${poWithItems.id.substring(0, 8)}`,
            },
          });

          // Actualizar (o crear) el registro de inventario sumando la cantidad
          await tx.inventory.upsert({
            where: { productId: item.productId },
            update: {
              quantity: {
                increment: item.quantity,
              },
            },
            create: {
              productId: item.productId,
              quantity: item.quantity,
            },
          });

          itemsUpdated++;
        } else {
          // El ítem no está vinculado a un producto, registrar una advertencia
          warnings.push({
            poItemId: item.id,
            message: `Ítem "${item.description}" sin ID de producto no puede ser ingresado a inventario.`,
          });
        }
      }

      // 3.2. Actualizar el estado de la Orden de Compra a "RECEIVED"
      // TODO: Aquí se podría recalcular el total si hubo discrepancias en precios o cantidades,
      // y aplicar impuestos (IVA) al total final antes de guardarlo.
      await tx.purchaseOrder.update({
        where: { id: poId },
        data: {
          status: PurchaseOrderStatus.RECEIVED,
        },
      });

      return { itemsUpdated, warnings };
    });

    // 4. Responder con éxito
    return NextResponse.json({
      id: poId,
      status: PurchaseOrderStatus.RECEIVED,
      itemsUpdated,
      warnings,
    });

  } catch (error) {
    console.error(`Error al recibir la Orden de Compra ${poId}:`, error);
    return NextResponse.json({ message: "Ocurrió un error interno al procesar la recepción." }, { status: 500 });
  }
}
