import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  try {
    const drivers = await db.driver.findMany({
      orderBy: {
        name: "asc",
      },
    });
    return NextResponse.json(drivers);
  } catch (error) {
    console.error("[API_DRIVERS_GET]", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const values = await req.json();

    if (!values.name) {
      return new NextResponse("Name is required", { status: 400 });
    }

    const driver = await db.driver.create({
      data: {
        ...values,
      },
    });

    return NextResponse.json(driver);
  } catch (error) {
    console.error("[API_DRIVERS_POST]", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}