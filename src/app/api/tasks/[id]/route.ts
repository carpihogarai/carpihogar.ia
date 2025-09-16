// src/app/api/tasks/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { z } from 'zod';
import { TaskPhase, TaskStatus } from '@prisma/client';

const PHASES: [TaskPhase, ...TaskPhase[]] = ['BASE', 'CANTEADO', 'LAMINADOS', 'ENSAMBLE', 'INSTALACION'];

const taskUpdateSchema = z.object({
  title: z.string().min(1).optional(),
  phase: z.enum(PHASES).optional(),
  dueAt: z.string().datetime().optional().nullable(),
  status: z.nativeEnum(TaskStatus).optional(),
});

// PATCH: Actualizar una tarea (fase, estado, etc.)
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();
    const validation = taskUpdateSchema.safeParse(body);

    if (!validation.success) {
      return new NextResponse(JSON.stringify(validation.error.flatten().fieldErrors), { status: 400 });
    }

    const task = await db.task.update({
      where: {
        id: params.id,
      },
      data: validation.data,
    });

    return NextResponse.json(task);
  } catch (error) {
    console.error("[TASK_PATCH]", error);
    return new NextResponse("Error interno del servidor", { status: 500 });
  }
}

// DELETE: Eliminar una tarea
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    await db.task.delete({
      where: {
        id: params.id,
      },
    });

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("[TASK_DELETE]", error);
    return new NextResponse("Error interno del servidor", { status: 500 });
  }
}
