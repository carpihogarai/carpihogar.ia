import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  try {
    const trucks = await db.truck.findMany({
      orderBy: {
        plate: "asc",
      },
    });
    return NextResponse.json(trucks);
  } catch (error) {
    console.error("[API_TRUCKS_GET]", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const values = await req.json();

    if (!values.plate) {
      return new NextResponse("Plate is required", { status: 400 });
    }

    const truck = await db.truck.create({
      data: {
        ...values,
      },
    });

    return NextResponse.json(truck);
  } catch (error) {
    console.error("[API_TRUCKS_POST]", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}