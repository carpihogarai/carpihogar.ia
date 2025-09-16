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
      return new NextResponse("Truck ID is required", { status: 400 });
    }

    const truck = await db.truck.update({
      where: {
        id,
      },
      data: {
        ...values,
      },
    });

    return NextResponse.json(truck);
  } catch (error) {
    console.error("[API_TRUCK_ID_PATCH]", error);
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
      return new NextResponse("Truck ID is required", { status: 400 });
    }

    await db.truck.delete({
      where: {
        id,
      },
    });

    return new NextResponse("Truck deleted", { status: 200 });
  } catch (error) {
    console.error("[API_TRUCK_ID_DELETE]", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}