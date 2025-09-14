// src/app/dashboard/purchase-orders/[id]/page.tsx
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
import { PurchaseOrderStatus } from "@prisma/client";

// --- Client Component para las Acciones ---
'use client'

interface PurchaseOrderActionsProps {
  poId: string;
  status: PurchaseOrderStatus;
}

const RECEIVABLE_STATUSES: PurchaseOrderStatus[] = ['SENT', 'ACCEPTED'];

function PurchaseOrderActions({ poId, status }: PurchaseOrderActionsProps) {
  const router = useRouter();
  const addToast = useToast();
  const [isReceiving, setIsReceiving] = useState(false);

  const canReceive = RECEIVABLE_STATUSES.includes(status);

  const handleExportPdf = () => {
    window.open(`/api/purchase-orders/${poId}/export/pdf`, '_blank');
  };

  const handleReceive = async () => {
    setIsReceiving(true);
    try {
      const response = await fetch(`/api/purchase-orders/${poId}/receive`, { method: 'POST' });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'Error al recibir la OC');

      addToast({
        title: "Orden de Compra Recibida",
        description: `Se actualizaron ${result.itemsUpdated} ítems en el inventario.`,
        type: "success",
      });
      router.refresh();
    } catch (error: any) {
      addToast({ title: "Error", description: error.message, type: "error" });
    } finally {
      setIsReceiving(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button onClick={handleReceive} disabled={!canReceive || isReceiving}>
        {isReceiving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Recibir OC
      </Button>
      <Button onClick={handleExportPdf} variant="ghost" size="icon">
        <FileDown className="h-4 w-4" />
        <span className="sr-only">Exportar a PDF</span>
      </Button>
    </div>
  );
}


// --- Server Component para la Página ---
export default async function PurchaseOrderDetailPage({ params }: { params: { id: string } }) {
  const purchaseOrder = await db.purchaseOrder.findUnique({
    where: { id: params.id },
    include: {
      items: { orderBy: { createdAt: 'asc' } },
      supplier: true,
    },
  });

  if (!purchaseOrder) {
    notFound();
  }

  const formatCurrency = (value: number) => {
    return `$${value.toFixed(2)}`;
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Orden de Compra #${purchaseOrder.id.substring(0, 8)}`}
        description={`Creada el ${purchaseOrder.createdAt.toLocaleDateString()}`}
        actions={<PurchaseOrderActions poId={purchaseOrder.id} status={purchaseOrder.status} />}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
            <CardHeader>
                <CardTitle>Proveedor</CardTitle>
            </CardHeader>
            <CardContent>
                <p className="font-semibold">{purchaseOrder.supplier.name}</p>
                <p className="text-sm text-muted-foreground">{purchaseOrder.supplier.contactEmail}</p>
            </CardContent>
        </Card>
        <Card>
            <CardHeader>
                <CardTitle>Estado</CardTitle>
            </CardHeader>
            <CardContent>
                <Badge variant="secondary">{purchaseOrder.status}</Badge>
            </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ítems de la Orden</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[50%]">Descripción</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead className="text-right">Precio Unit. (USD)</TableHead>
                <TableHead className="text-right">Subtotal (USD)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {purchaseOrder.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-medium">{item.description}</TableCell>
                  <TableCell className="text-right">{item.quantity}</TableCell>
                  <TableCell className="text-right">{formatCurrency(item.unitPriceUSD)}</TableCell>
                  <TableCell className="text-right font-semibold">{formatCurrency(item.quantity * item.unitPriceUSD)}</TableCell>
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
                    <span>{formatCurrency(purchaseOrder.subtotalUSD)}</span>
                </div>
                <div className="flex justify-between font-bold text-lg">
                    <span>Total (USD):</span>
                    <span>{formatCurrency(purchaseOrder.totalUSD)}</span>
                </div>
            </div>
        </CardFooter>
      </Card>
    </div>
  );
}
