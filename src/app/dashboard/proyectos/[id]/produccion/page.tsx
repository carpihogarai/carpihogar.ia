// src/app/dashboard/proyectos/[id]/produccion/page.tsx
import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Kanban } from "@/components/production/Kanban";

export default async function ProduccionPage({ params }: { params: { id: string } }) {
  const projectId = params.id;

  const project = await db.project.findUnique({
    where: { id: projectId },
  });

  if (!project) {
    notFound();
  }

  const initialTasks = await db.task.findMany({
    where: { projectId },
    orderBy: { createdAt: 'asc' },
  });

  return (
    <div className="h-full flex flex-col">
      <PageHeader
        title={`Producción: ${project.name}`}
        description="Arrastra las tareas entre fases para actualizar su estado."
      />
      <div className="flex-1 overflow-x-auto">
        <Kanban initialTasks={initialTasks} projectId={projectId} />
      </div>
    </div>
  );
}
