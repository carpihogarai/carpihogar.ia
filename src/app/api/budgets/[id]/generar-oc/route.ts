// src/app/api/budgets/[id]/generar-oc/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { PurchaseOrderStatus } from '@prisma/client';

// Interfaz para la estructura de un ítem con faltante calculado
interface DeficitItem {
  product: {
    id: string;
    name: string;
    priceUSD: number;
    defaultSupplierId: string | null;
  };
  faltante: number;
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const budgetId = params.id;

  // 1. Consultar el presupuesto y sus ítems con productos e inventario asociados
  const budget = await db.budget.findUnique({
    where: { id: budgetId },
    include: {
      items: {
        where: { productId: { not: null } }, // Ignorar ítems sin producto asociado
        include: {
          product: {
            include: {
              inventory: {
                select: { quantity: true },
              },
            },
          },
        },
      },
    },
  });

  if (!budget) {
    return NextResponse.json({ message: `Presupuesto con ID ${budgetId} no encontrado.` }, { status: 404 });
  }

  // 2. Calcular los faltantes para cada ítem
  const itemsConFaltante: DeficitItem[] = [];
  for (const item of budget.items) {
    if (item.product) {
      const stockActual = item.product.inventory?.quantity ?? 0;
      const faltante = Math.max(0, item.qty - stockActual);

      if (faltante > 0) {
        itemsConFaltante.push({
          product: {
            id: item.product.id,
            name: item.product.name,
            priceUSD: item.product.priceUSD,
            defaultSupplierId: item.product.defaultSupplierId,
          },
          faltante,
        });
      }
    }
  }

  if (itemsConFaltante.length === 0) {
    return NextResponse.json({ message: 'No hay faltantes de stock para este presupuesto. No se generaron órdenes de compra.' }, { status: 400 });
  }

  // 3. Agrupar los ítems faltantes por proveedor
  const groupedBySupplier = new Map<string | null, DeficitItem[]>();
  for (const item of itemsConFaltante) {
    const supplierId = item.product.defaultSupplierId;
    if (!groupedBySupplier.has(supplierId)) {
      groupedBySupplier.set(supplierId, []);
    }
    groupedBySupplier.get(supplierId)!.push(item);
  }

  try {
    // 4. Iniciar una transacción para crear todas las OCs y sus ítems de forma atómica
    const purchaseOrderIds = await db.$transaction(async (tx) => {
      const newPurchaseOrderIds: string[] = [];
      let pendingSupplierId: string | null = null;

      // 4.1. Manejar el grupo de proveedores desconocidos/nulos
      if (groupedBySupplier.has(null)) {
        const pendingSupplier = await tx.supplier.upsert({
            where: { name: 'Proveedor Pendiente' },
            update: {},
            create: { name: 'Proveedor Pendiente', contactEmail: 'admin@example.com' },
        });
        pendingSupplierId = pendingSupplier.id;
        
        const nullSupplierItems = groupedBySupplier.get(null)!;
        groupedBySupplier.delete(null);
        groupedBySupplier.set(pendingSupplierId, nullSupplierItems);
      }

      // 4.2. Crear una OC por cada grupo de proveedor
      for (const [supplierId, items] of groupedBySupplier.entries()) {
        // TODO: Implementar snapshot de precios. El precio unitario debería copiarse
        // desde el producto en este momento para que no cambie si el precio del producto se actualiza.
        const subtotal = items.reduce((acc, item) => acc + item.faltante * item.product.priceUSD, 0);
        
        // TODO: Aplicar IVA y otros impuestos. Actualmente el total es igual al subtotal.
        // const IVA_RATE = 0.16; // Obtener de la configuración global
        // const total = subtotal * (1 + IVA_RATE);
        const total = subtotal;

        const purchaseOrder = await tx.purchaseOrder.create({
          data: {
            supplierId: supplierId!,
            status: PurchaseOrderStatus.DRAFT,
            subtotalUSD: subtotal,
            totalUSD: total,
            // Crear los ítems de la OC anidados
            items: {
              createMany: {
                data: items.map(item => ({
                  productId: item.product.id,
                  description: item.product.name,
                  quantity: item.faltante,
                  unitPriceUSD: item.product.priceUSD,
                })),
              },
            },
          },
        });
        newPurchaseOrderIds.push(purchaseOrder.id);
      }

      return newPurchaseOrderIds;
    });

    // 5. Responder con éxito
    return NextResponse.json(
      {
        message: `Se generaron ${purchaseOrderIds.length} órdenes de compra.`,
        purchaseOrderIds,
        groups: purchaseOrderIds.length,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("Error al generar órdenes de compra:", error);
    return NextResponse.json({ message: "Ocurrió un error interno al procesar la solicitud." }, { status: 500 });
  }
}
