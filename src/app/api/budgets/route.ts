import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/db';

// Esquema de validación para cada item del presupuesto
const BudgetItemSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().positive(), // El precio unitario se envía desde el front-end (snapshot)
});

// Esquema de validación para el cuerpo de la solicitud POST
const CreateBudgetSchema = z.object({
  projectId: z.number().int().positive(),
  items: z.array(BudgetItemSchema).min(1, "El presupuesto debe tener al menos un item."),
});

export async function POST(request: Request) {
  try {
    // 1. Parsear y validar el cuerpo de la solicitud
    const body = await request.json();
    const validation = CreateBudgetSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json({ message: "Datos inválidos", errors: validation.error.flatten().fieldErrors }, { status: 400 });
    }

    const { projectId, items } = validation.data;

    // 2. Obtener la configuración actual (IVA y tasa BCV)
    const settings = await prisma.settings.findFirst();
    if (!settings) {
      throw new Error("La configuración del sistema (IVA, BCV) no ha sido establecida.");
    }

    // 3. Crear el presupuesto y sus items en una transacción
    const newBudget = await prisma.$transaction(async (tx) => {
      const budget = await tx.budget.create({
        data: {
          projectId: projectId,
          ivaRate: settings.iva, // Snapshot de la tasa de IVA
          bcvRate: settings.bcv, // Snapshot de la tasa de BCV
          locked: false,
        },
      });

      // Preparar los items del presupuesto
      const budgetItemsData = items.map(item => ({
        budgetId: budget.id,
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice, // Usar el precio de snapshot enviado
      }));

      // Insertar todos los items
      await tx.budgetItem.createMany({
        data: budgetItemsData,
      });

      return budget;
    });

    // 4. Devolver el ID del nuevo presupuesto
    return NextResponse.json({ id: newBudget.id }, { status: 201 });

  } catch (error) {
    console.error("Error al crear el presupuesto:", error);
    const errorMessage = error instanceof Error ? error.message : "Ocurrió un error inesperado.";
    return NextResponse.json({ message: "No se pudo crear el presupuesto", error: errorMessage }, { status: 500 });
  }
}