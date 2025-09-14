import { db } from "@/lib/db";
import { ShipmentsBoard } from "@/components/freight/ShipmentsBoard";
import { notFound } from "next/navigation";

interface ProjectFreightPageProps {
  params: {
    id: string;
  };
}

const ProjectFreightPage = async ({ params }: ProjectFreightPageProps) => {
  const { id: projectId } = params;

  if (!projectId) {
    return notFound();
  }

  const project = await db.project.findUnique({
    where: { id: projectId },
  });

  if (!project) {
    return notFound();
  }

  const [shipments, trucks, drivers] = await Promise.all([
    db.shipment.findMany({
      where: { projectId },
      include: { truck: true, driver: true },
      orderBy: { pickupAt: "asc" },
    }),
    db.truck.findMany({ orderBy: { plate: "asc" } }),
    db.driver.findMany({ orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="p-6">
      <h1 className="text-3xl font-bold mb-4">Fletes del Proyecto: {project.name}</h1>
      <ShipmentsBoard
        initialShipments={shipments}
        trucks={trucks}
        drivers={drivers}
        projectId={projectId}
      />
    </div>
  );
};

export default ProjectFreightPage;
