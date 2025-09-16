// src/app/api/inventario/import/route.ts

/**
 * NOTA DE DEPENDENCIA:
 * Este endpoint requiere `papaparse`. Por favor, instálalo ejecutando:
 * npm install papaparse && npm install -D @types/papaparse
 */
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import Papa from 'papaparse';
import { db } from '@/lib/db';
import { StockMovementType } from '@prisma/client';

// 1. Esquema de validación con Zod para cada fila del CSV
const CsvRowSchema = z.object({
  code: z.string().min(1, 'El código no puede estar vacío.'),
  name: z.string().min(1, 'El nombre no puede estar vacío.'),
  priceUSD: z.coerce.number().gte(0, 'El precio debe ser un número positivo.'),
  stockUnit: z.string().min(1, 'La unidad de stock no puede estar vacía.'),
  quantity: z.coerce.number().gte(0, 'La cantidad debe ser un número positivo.'),
  category: z.string().min(1, 'La categoría no puede estar vacía.'),
});

// 2. Cabeceras esperadas en el CSV
const EXPECTED_HEADERS = ['code', 'name', 'priceUSD', 'stockUnit', 'quantity', 'category'];

export async function POST(request: NextRequest) {
  // 3. Obtener el archivo del form-data
  const formData = await request.formData();
  const file = formData.get('file') as File;

  if (!file) {
    return NextResponse.json({ message: 'Archivo no encontrado en la solicitud.' }, { status: 400 });
  }

  const fileContent = await file.text();

  // 4. Parsear el CSV
  const parsedCsv = Papa.parse(fileContent, {
    header: true,
    skipEmptyLines: true,
  });

  // 5. Validar cabeceras
  const headers = parsedCsv.meta.fields || [];
  const hasAllHeaders = EXPECTED_HEADERS.every((h) => headers.includes(h));

  if (!hasAllHeaders) {
    return NextResponse.json(
      {
        message: 'Las cabeceras del archivo CSV son inválidas.',
        expected: EXPECTED_HEADERS,
        found: headers,
      },
      { status: 400 }
    );
  }

  const results = {
    created: 0,
    updated: 0,
    movements: 0,
  };
  const errors: { row: number; message: string }[] = [];

  // 6. Procesar cada fila dentro de una transacción de base de datos
  try {
    await db.$transaction(async (tx) => {
      for (const [index, row] of parsedCsv.data.entries()) {
        const rowIndex = index + 2; // +1 para el índice base 1, +1 para la cabecera
        
        // 6.1. Validar la fila con Zod
        const validation = CsvRowSchema.safeParse(row);
        if (!validation.success) {
          errors.push({
            row: rowIndex,
            message: validation.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; '),
          });
          continue; // Saltar a la siguiente fila
        }

        const { code, name, priceUSD, stockUnit, quantity, category: categoryName } = validation.data;

        // 6.2. Upsert de Categoría
        const category = await tx.category.upsert({
          where: { name: categoryName },
          update: {},
          create: { name: categoryName },
        });

        // 6.3. Upsert de Producto (crear o actualizar)
        const existingProduct = await tx.product.findUnique({ where: { code } });

        let product;
        if (existingProduct) {
          // Actualizar producto existente
          product = await tx.product.update({
            where: { id: existingProduct.id },
            data: {
              name,
              priceUSD,
              stockUnit,
              categoryId: category.id,
            },
          });
          results.updated++;
        } else {
          // Crear nuevo producto
          product = await tx.product.create({
            data: {
              code,
              name,
              priceUSD,
              stockUnit,
              categoryId: category.id,
            },
          });
          results.created++;
        }

        // 6.4. Actualizar inventario (sumar cantidad)
        if (quantity > 0) {
            await tx.inventory.upsert({
                where: { productId: product.id },
                update: {
                    quantity: {
                        increment: quantity,
                    },
                },
                create: {
                    productId: product.id,
                    quantity: quantity,
                },
            });

            // 6.5. Registrar movimiento de stock
            await tx.stockMovement.create({
                data: {
                    productId: product.id,
                    quantity: quantity, // Cantidad positiva para ajuste de entrada
                    type: StockMovementType.ADJUST,
                    description: `Ajuste por importación masiva desde CSV (Fila ${rowIndex}).`,
                },
            });
            results.movements++;
        }
      }

      // Si alguna fila con errores causó que se lanzara una excepción,
      // la transacción se revierte automáticamente. Si solo se agregaron errores
      // al array `errors`, la transacción se completará para las filas válidas.
      // Para un "todo o nada" estricto, lanzaríamos un error aquí si `errors.length > 0`.
      // Por ahora, se procesan las filas válidas y se reportan las inválidas.
    });
  } catch (error) {
    console.error('Error en la transacción de importación:', error);
    return NextResponse.json(
      { message: 'Ocurrió un error inesperado durante el procesamiento en la base de datos.' },
      { status: 500 }
    );
  }

  // 7. Devolver el resultado
  return NextResponse.json(
    {
      created: results.created,
      updated: results.updated,
      movements: results.movements,
      errors: errors,
    },
    { status: 200 }
  );
}
