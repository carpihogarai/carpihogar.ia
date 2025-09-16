// src/app/api/purchase-orders/[id]/export/pdf/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const poId = params.id;

  // 1. Obtener datos de la OC, proveedor y configuración
  const purchaseOrder = await db.purchaseOrder.findUnique({
    where: { id: poId },
    include: { items: true, supplier: true },
  });

  const settings = await db.settings.findFirst();

  if (!purchaseOrder) {
    return NextResponse.json({ message: `Orden de Compra con ID ${poId} no encontrada.` }, { status: 404 });
  }

  // 2. Crear un nuevo documento PDF
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage();
  const { width, height } = page.getSize();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const fontSize = 10;
  const margin = 50;
  let y = height - margin;

  // --- Encabezado ---
  page.drawText(settings?.companyName || 'Mi Empresa', {
    x: margin,
    y,
    font: boldFont,
    size: 20,
  });
  y -= 30;

  page.drawText('ORDEN DE COMPRA', {
    x: width - margin - 180,
    y,
    font: boldFont,
    size: 18,
    color: rgb(0.5, 0.5, 0.5),
  });
  y -= 20;
  page.drawText(`ID: ${purchaseOrder.id.substring(0, 12)}...`, {
    x: width - margin - 180,
    y,
    size: fontSize,
  });
  y -= 15;
  page.drawText(`Fecha: ${purchaseOrder.createdAt.toLocaleDateString()}`,
    {
      x: width - margin - 180,
      y,
      size: fontSize,
    }
  );
  y -= 30;

  // --- Datos del Proveedor ---
  page.drawText('PROVEEDOR:', { x: margin, y, font: boldFont, size: fontSize });
  y -= 15;
  page.drawText(purchaseOrder.supplier.name, { x: margin, y, size: fontSize });
  y -= 12;
  if (purchaseOrder.supplier.contactEmail) {
    page.drawText(purchaseOrder.supplier.contactEmail, { x: margin, y, size: fontSize });
  }
  y -= 30;

  // --- Tabla de Ítems ---
  const tableHeaders = ['Descripción', 'Cant.', 'P. Unitario', 'Subtotal'];
  const colX = [margin, width - 200, width - 130, width - margin - 60];

  tableHeaders.forEach((header, i) => {
    page.drawText(header, { x: colX[i], y, font: boldFont, size: fontSize });
  });
  y -= 20;

  purchaseOrder.items.forEach(item => {
    const subtotal = item.quantity * item.unitPriceUSD;
    page.drawText(item.description.substring(0, 50), { x: colX[0], y, size: fontSize, font });
    page.drawText(item.quantity.toString(), { x: colX[1], y, size: fontSize, font });
    page.drawText(`$${item.unitPriceUSD.toFixed(2)}`, { x: colX[2], y, size: fontSize, font });
    page.drawText(`$${subtotal.toFixed(2)}`, { x: colX[3], y, size: fontSize, font });
    y -= 15;
  });
  y -= 20;

  // --- Totales ---
  page.drawText(`Subtotal:`, { x: width - margin - 150, y, size: fontSize, font });
  page.drawText(`$${purchaseOrder.subtotalUSD.toFixed(2)}`, { x: width - margin - 60, y, size: fontSize, font });
  y -= 20;
  page.drawText(`Total (USD):`, { x: width - margin - 150, y, size: fontSize + 2, font: boldFont });
  page.drawText(`$${purchaseOrder.totalUSD.toFixed(2)}`, { x: width - margin - 60, y, size: fontSize + 2, font: boldFont });
  y -= 40;

  // --- Pie de página ---
  // TODO: Agregar un espacio para firma de autorizado.
  page.drawText('Emitido por el sistema CARPiHOGAR.', {
    x: margin,
    y,
    size: 8,
    color: rgb(0.5, 0.5, 0.5),
  });

  // 3. Serializar el PDF a bytes
  const pdfBytes = await pdfDoc.save();

  // 4. Devolver la respuesta
  return new NextResponse(pdfBytes, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="oc-${purchaseOrder.id.substring(0, 8)}.pdf"`,
    },
  });
}
