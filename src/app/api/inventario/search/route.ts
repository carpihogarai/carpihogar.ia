// src/app/api/inventario/search/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q');

  // 1. Validar que el parámetro 'q' exista y no esté vacío.
  if (!q || typeof q !== 'string' || q.trim() === '') {
    return NextResponse.json(
      { message: 'El parámetro de búsqueda "q" es requerido y no puede estar vacío.' },
      { status: 400 }
    );
  }

  try {
    // 2. Buscar en la base de datos por 'code' y 'name'.
    const products = await db.product.findMany({
      where: {
        OR: [
          {
            name: {
              contains: q,
              mode: 'insensitive', // Búsqueda case-insensitive
            },
          },
          {
            code: {
              contains: q,
              mode: 'insensitive',
            },
          },
        ],
      },
      // 3. Incluir la cantidad del inventario relacionado.
      include: {
        inventory: {
          select: {
            quantity: true,
          },
        },
      },
      // 4. Limitar los resultados.
      take: 20,
    });

    // 5. Mapear el resultado al formato de respuesta deseado.
    const responseData = products.map((product) => ({
      id: product.id,
      code: product.code,
      name: product.name,
      priceUSD: product.priceUSD,
      stock: product.inventory?.quantity ?? 0, // Usar 0 si no hay registro de inventario
      stockUnit: product.stockUnit,
    }));

    return NextResponse.json(responseData);
    
  } catch (error) {
    console.error('Error en la búsqueda de inventario:', error);
    return NextResponse.json(
      { message: 'Ocurrió un error interno en el servidor.' },
      { status: 500 }
    );
  }
}
