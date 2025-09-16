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
      return new NextResponse("Driver ID is required", { status: 400 });
    }

    const driver = await db.driver.update({
      where: {
        id,
      },
      data: {
        ...values,
      },
    });

    return NextResponse.json(driver);
  } catch (error) {
    console.error("[API_DRIVER_ID_PATCH]", error);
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
      return new NextResponse("Driver ID is required", { status: 400 });
    }

    await db.driver.delete({
      where: {
        id,
      },
    });

    return new NextResponse("Driver deleted", { status: 200 });
  } catch (error) {
    console.error("[API_DRIVER_ID_DELETE]", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}