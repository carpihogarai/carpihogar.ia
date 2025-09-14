import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function PATCH(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const values = await req.json();

    if (!id) {
      return new NextResponse("Shipment ID is required", { status: 400 });
    }

    // TODO: Implementar cálculo de costo de ruta/combustible al actualizar.
    // TODO: Implementar notificaciones (WhatsApp/Email) al cambiar estado.

    const shipment = await db.shipment.update({
      where: {
        id,
      },
      data: {
        ...values,
        ...(values.pickupAt && { pickupAt: new Date(values.pickupAt) }),
        ...(values.eta && { eta: new Date(values.eta) }),
      },
    });

    return NextResponse.json(shipment);
  } catch (error) {
    console.error("[API_SHIPMENT_ID_PATCH]", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;

    if (!id) {
      return new NextResponse("Shipment ID is required", { status: 400 });
    }

    await db.shipment.delete({
      where: {
        id,
      },
    });

    return new NextResponse("Shipment deleted", { status: 200 });
  } catch (error) {
    console.error("[API_SHIPMENT_ID_DELETE]", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}
