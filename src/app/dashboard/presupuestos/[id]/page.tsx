// src/app/dashboard/presupuestos/[id]/page.tsx
import { db } from "@/lib/db";
import { notFound, useRouter } from "next/navigation";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { useState } from "react";
import { Loader2, FileDown } from "lucide-react";
import { Separator } from "@/components/ui/separator";

// --- Client Component para las Acciones ---
'use client'

interface BudgetActionsProps {
  budgetId: string;
  isLocked: boolean;
}

function BudgetActions({ budgetId, isLocked }: BudgetActionsProps) {
  const router = useRouter();
  const addToast = useToast();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isGeneratingOC, setIsGeneratingOC] = useState(false);
  const [isReserving, setIsReserving] = useState(false);
  const [isReleasing, setIsReleasing] = useState(false);

  const anyActionRunning = isConfirming || isGeneratingOC || isReserving || isReleasing;

  const handleExportPdf = () => {
    window.open(`/api/budgets/${budgetId}/export/pdf`, '_blank');
  };

  const handleReserve = async () => {
    setIsReserving(true);
    try {
      const response = await fetch(`/api/budgets/${budgetId}/reserve`, { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Error al reservar');

      addToast({
        title: "Reserva Procesada",
        description: `${result.message}. Errores: ${result.errors?.length ?? 0}`,
        type: result.errors?.length > 0 ? "warning" : "success",
      });
      router.refresh();
    } catch (error: any) {
      addToast({ title: "Error", description: error.message, type: "error" });
    } finally {
      setIsReserving(false);
    }
  };

  const handleRelease = async () => {
    setIsReleasing(true);
    try {
      const response = await fetch(`/api/budgets/${budgetId}/release`, { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Error al liberar');

      addToast({
        title: "Stock Liberado",
        description: result.message,
        type: "success",
      });
      router.refresh();
    } catch (error: any) {
      addToast({ title: "Error", description: error.message, type: "error" });
    } finally {
      setIsReleasing(false);
    }
  };

  const handleConfirm = async () => {
    setIsConfirming(true);
    try {
      const response = await fetch(`/api/budgets/${budgetId}/confirm`, { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Error al confirmar');

      addToast({
        title: "Presupuesto Confirmado",
        description: "El presupuesto ha sido 'congelado' exitosamente.",
        type: "success",
      });
      router.refresh();
    } catch (error: any) {
      addToast({ title: "Error", description: error.message, type: "error" });
    } finally {
      setIsConfirming(false);
    }
  };

  const handleGenerateOC = async () => {
    setIsGeneratingOC(true);
    try {
      const response = await fetch(`/api/budgets/${budgetId}/generar-oc`, { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Error al generar OC');

      addToast({
        title: "Proceso Completado",
        description: result.message || `Se generaron ${result.groups} órdenes de compra.`,
        type: "success",
      });
    } catch (error: any) {
      addToast({ title: "Error", description: error.message, type: "error" });
    } finally {
      setIsGeneratingOC(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={handleReserve} disabled={isLocked || anyActionRunning} variant="outline">
        {isReserving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Reservar Stock
      </Button>
      <Button onClick={handleRelease} disabled={anyActionRunning} variant="outline">
        {isReleasing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Liberar Stock
      </Button>
      
      <Separator orientation="vertical" className="h-6 mx-2" />

      <Button onClick={handleConfirm} disabled={isLocked || anyActionRunning}>
        {isConfirming && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {isLocked ? "Confirmado" : "Confirmar"}
      </Button>
      <Button onClick={handleGenerateOC} disabled={anyActionRunning} variant="secondary">
        {isGeneratingOC && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Generar OC
      </Button>

      <Button onClick={handleExportPdf} disabled={anyActionRunning} variant="ghost" size="icon">
        <FileDown className="h-4 w-4" />
        <span className="sr-only">Exportar a PDF</span>
      </Button>
    </div>
  );
}


// --- Server Component para la Página ---
export default async function BudgetDetailPage({ params }: { params: { id: string } }) {
  const budget = await db.budget.findUnique({
    where: { id: params.id },
    include: {
      items: {
        orderBy: {
          createdAt: 'asc',
        },
      },
    },
  });

  if (!budget) {
    notFound();
  }

  const formatCurrency = (value: number | null | undefined) => {
    return `$${(value ?? 0).toFixed(2)}`;
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Presupuesto #${budget.id.substring(0, 8)}`}
        description={`Creado el ${budget.createdAt.toLocaleDateString()}`}
        actions={<BudgetActions budgetId={budget.id} isLocked={budget.locked} />}
      />

      <Card>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle>Detalles del Presupuesto</CardTitle>
              <CardDescription>
                Un resumen de los ítems y costos asociados.
              </CardDescription>
            </div>
            <Badge variant={budget.locked ? "default" : "secondary"}>
              {budget.locked ? "Confirmado" : "Borrador"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50%]">Descripción</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead>Unidad</TableHead>
                <TableHead className="text-right">Precio Unit. (USD)</TableHead>
                <TableHead className="text-right">Subtotal (USD)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {budget.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.description}</TableCell>
                  <TableCell className="text-right">{item.qty}</TableCell>
                  <TableCell>{item.unit}</TableCell>
                  <TableCell className="text-right">{formatCurrency(item.unitPriceUSD)}</TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(item.qty * item.unitPriceUSD)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
        <Separator />
        <CardFooter className="flex justify-end pt-6">
            <div className="w-full max-w-xs space-y-2 text-right">
                <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span>{formatCurrency(budget.totalUSD)}</span>
                </div>
                {budget.locked && (
                    <>
                        <div className="flex justify-between text-sm text-muted-foreground">
                            <span>IVA ({budget.vatPercentSnapshot}%):</span>
                            <span>{formatCurrency(budget.totalUSD * (budget.vatPercentSnapshot ?? 0) / 100)}</span>
                        </div>
                        <Separator />
                        <div className="flex justify-between font-bold text-lg">
                            <span>Total Final:</span>
                            <span>{formatCurrency(budget.totalUSD * (1 + (budget.vatPercentSnapshot ?? 0) / 100))}</span>
                        </div>
                    </>
                )}
                 {!budget.locked && (
                    <div className="flex justify-between font-bold text-lg">
                        <span>Total (USD):</span>
                        <span>{formatCurrency(budget.totalUSD)}</span>
                    </div>
                 )}
            </div>
        </CardFooter>
      </Card>
    </div>
  );
}
