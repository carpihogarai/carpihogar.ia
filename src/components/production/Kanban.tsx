// src/components/production/Kanban.tsx
'use client';

import { useState, useMemo } from 'react';
import { DndContext, DragEndEvent, useDraggable, useDroppable } from '@dnd-kit/core';
import { Task, TaskPhase, TaskStatus } from '@prisma/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PlusCircle, GripVertical } from 'lucide-react';

// NOTA: Este componente requiere @dnd-kit. Instalar con:
// npm install @dnd-kit/core @dnd-kit/sortable

const PHASES: TaskPhase[] = ['BASE', 'CANTEADO', 'LAMINADOS', 'ENSAMBLE', 'INSTALACION'];
const STATUSES: TaskStatus[] = ['PENDIENTE', 'ACTIVO', 'TERMINADO'];

interface KanbanProps {
  initialTasks: Task[];
  projectId: string;
}

export function Kanban({ initialTasks, projectId }: KanbanProps) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { addToast } = useToast();

  const columns = useMemo(() => PHASES.map(phase => ({
    id: phase,
    title: phase.charAt(0).toUpperCase() + phase.slice(1).toLowerCase(),
    tasks: tasks.filter(task => task.phase === phase),
  })), [tasks]);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const taskId = active.id as string;
    const newPhase = over.id as TaskPhase;
    const originalTasks = tasks;

    // Optimistic UI update
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, phase: newPhase } : t));

    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phase: newPhase }),
      });
      if (!response.ok) throw new Error('Error al mover la tarea');
      addToast({ title: 'Tarea movida', description: `La tarea se movió a la fase ${newPhase}.`, type: 'success' });
    } catch (error) {
      setTasks(originalTasks); // Revert on error
      addToast({ title: 'Error', description: 'No se pudo mover la tarea.', type: 'error' });
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    const originalTasks = tasks;
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus } : t));
    try {
      await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
    } catch (error) {
      setTasks(originalTasks);
      addToast({ title: 'Error', description: 'No se pudo actualizar el estado.', type: 'error' });
    }
  };

  const handleCreateTask = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const data = {
      title: formData.get('title') as string,
      phase: formData.get('phase') as TaskPhase,
      dueAt: formData.get('dueAt') ? new Date(formData.get('dueAt') as string).toISOString() : undefined,
    };

    try {
      const response = await fetch(`/api/projects/${projectId}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const newTask = await response.json();
      if (!response.ok) throw new Error('Error al crear la tarea');
      
      setTasks(prev => [...prev, newTask]);
      addToast({ title: 'Tarea Creada', type: 'success' });
      setIsModalOpen(false);
    } catch (error) {
      addToast({ title: 'Error', description: 'No se pudo crear la tarea.', type: 'error' });
    }
  };

  return (
    <DndContext onDragEnd={handleDragEnd}>
      <div className="flex gap-4 p-4 h-full items-start">
        {columns.map(col => (
          <KanbanColumn key={col.id} id={col.id} title={col.title} tasks={col.tasks} onStatusChange={handleStatusChange} />
        ))}
        <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="mt-2 h-10 w-72 flex-shrink-0">
              <PlusCircle className="mr-2 h-4 w-4" /> Nueva Tarea
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Crear Nueva Tarea</DialogTitle></DialogHeader>
            <form onSubmit={handleCreateTask} className="space-y-4">
              <div>
                <Label htmlFor="title">Título</Label>
                <Input id="title" name="title" required />
              </div>
              <div>
                <Label htmlFor="dueAt">Fecha Límite</Label>
                <Input id="dueAt" name="dueAt" type="date" />
              </div>
              <div>
                <Label htmlFor="phase">Fase Inicial</Label>
                <Select name="phase" defaultValue={PHASES[0]}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PHASES.map(p => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Button type="submit">Crear Tarea</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </DndContext>
  );
}

function KanbanColumn({ id, title, tasks, onStatusChange }: { id: string; title: string; tasks: Task[]; onStatusChange: (taskId: string, status: TaskStatus) => void; }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} className={`flex flex-col w-72 flex-shrink-0 h-full rounded-lg transition-colors ${isOver ? 'bg-muted' : 'bg-muted/50'}`}>
      <div className="p-4 border-b">
        <h3 className="font-semibold flex items-center justify-between">
          {title}
          <Badge variant="secondary">{tasks.length}</Badge>
        </h3>
      </div>
      <div className="p-2 space-y-2 overflow-y-auto flex-1">
        {tasks.map(task => (
          <KanbanCard key={task.id} task={task} onStatusChange={onStatusChange} />
        ))}
      </div>
    </div>
  );
}

function KanbanCard({ task, onStatusChange }: { task: Task; onStatusChange: (taskId: string, status: TaskStatus) => void; }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: task.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;

  const statusColor: { [key in TaskStatus]: string } = {
    PENDIENTE: 'bg-yellow-500',
    ACTIVO: 'bg-blue-500',
    TERMINADO: 'bg-green-500',
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes}>
      <Card className="hover:shadow-md">
        <CardHeader className="p-3">
          <CardTitle className="text-sm font-medium flex items-start justify-between">
            {task.title}
            <div {...listeners} className="cursor-grab p-1 text-muted-foreground hover:bg-accent rounded-sm">
              <GripVertical className="h-4 w-4" />
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0 space-y-2">
          {/* TODO: Implementar checklist de subtareas y mostrar progreso */}
          {/* TODO: Mostrar iconos de adjuntos si existen */}
          {task.dueAt && <p className="text-xs text-muted-foreground">Vence: {new Date(task.dueAt).toLocaleDateString()}</p>}
          <div className="flex items-center justify-between">
            <Select value={task.status} onValueChange={(value: TaskStatus) => onStatusChange(task.id, value)}>
              <SelectTrigger className="h-7 text-xs w-auto">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map(s => (
                  <SelectItem key={s} value={s} className="text-xs">
                    <span className={`inline-block w-2 h-2 rounded-full mr-2 ${statusColor[s]}`}></span>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {/* TODO: Agregar filtro por responsable/avatar */}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
