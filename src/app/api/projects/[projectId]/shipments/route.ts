import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { ShipmentStatus } from "@prisma/client";

export async function GET(
  req: Request,
  { params }: { params: { projectId: string } }
) {
  try {
    const { projectId } = params;
    if (!projectId) {
      return new NextResponse("Project ID is required", { status: 400 });
    }

    const shipments = await db.shipment.findMany({
      where: {
        projectId,
      },
      include: {
        truck: true,
        driver: true,
      },
      orderBy: {
        pickupAt: "asc",
      },
    });

    return NextResponse.json(shipments);
  } catch (error) {
    console.error("[API_PROJECT_SHIPMENTS_GET]", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: { projectId: string } }
) {
  try {
    const { projectId } = params;
    const values = await req.json();

    if (!projectId) {
      return new NextResponse("Project ID is required", { status: 400 });
    }
    
    const { truckId, driverId, pickupAt, eta, costUSD, status } = values;

    const shipment = await db.shipment.create({
      data: {
        projectId,
        truckId,
        driverId,
        pickupAt: pickupAt ? new Date(pickupAt) : null,
        eta: eta ? new Date(eta) : null,
        costUSD,
        status: status || ShipmentStatus.SCHEDULED,
      },
    });

    return NextResponse.json(shipment);
  } catch (error) {
    console.error("[API_PROJECT_SHIPMENTS_POST]", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}