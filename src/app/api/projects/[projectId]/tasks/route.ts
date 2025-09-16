// src/app/api/projects/[projectId]/tasks/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { z } from 'zod';
import { TaskPhase, TaskStatus } from '@prisma/client';

const PHASES: [TaskPhase, ...TaskPhase[]] = ['BASE', 'CANTEADO', 'LAMINADOS', 'ENSAMBLE', 'INSTALACION'];

const taskCreateSchema = z.object({
  title: z.string().min(1, "El título es requerido."),
  phase: z.enum(PHASES),
  dueAt: z.string().datetime().optional(),
  status: z.nativeEnum(TaskStatus).optional(),
});

// GET: Obtener todas las tareas de un proyecto
export async function GET(request: NextRequest, { params }: { params: { projectId: string } }) {
  try {
    const tasks = await db.task.findMany({
      where: {
        projectId: params.projectId,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
    return NextResponse.json(tasks);
  } catch (error) {
    console.error("[TASKS_GET]", error);
    return new NextResponse("Error interno del servidor", { status: 500 });
  }
}

// POST: Crear una nueva tarea en un proyecto
export async function POST(request: NextRequest, { params }: { params: { projectId: string } }) {
  try {
    const body = await request.json();
    const validation = taskCreateSchema.safeParse(body);

    if (!validation.success) {
      return new NextResponse(JSON.stringify(validation.error.flatten().fieldErrors), { status: 400 });
    }

    const { title, phase, dueAt, status } = validation.data;

    const task = await db.task.create({
      data: {
        projectId: params.projectId,
        title,
        phase,
        dueAt,
        status: status || 'PENDIENTE',
      },
    });

    return NextResponse.json(task, { status: 201 });
  } catch (error) {
    console.error("[TASKS_POST]", error);
    return new NextResponse("Error interno del servidor", { status: 500 });
  }
}
