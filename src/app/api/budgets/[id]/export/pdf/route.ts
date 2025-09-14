// src/app/api/budgets/[id]/export/pdf/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const budgetId = params.id;

  // 1. Obtener datos del presupuesto y de la configuración
  const budget = await db.budget.findUnique({
    where: { id: budgetId },
    include: { items: true },
  });

  const settings = await db.settings.findFirst();

  if (!budget) {
    return NextResponse.json({ message: `Presupuesto con ID ${budgetId} no encontrado.` }, { status: 404 });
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
  // TODO: Cargar y dibujar el logo desde settings.logoUrl si existe.
  page.drawText(settings?.companyName || 'Mi Empresa', {
    x: margin,
    y,
    font: boldFont,
    size: 20,
  });
  y -= 30;

  page.drawText('PRESUPUESTO', {
    x: width - margin - 150,
    y,
    font: boldFont,
    size: 18,
    color: rgb(0.5, 0.5, 0.5),
  });
  y -= 20;
  page.drawText(`ID: ${budget.id.substring(0, 12)}...`, {
    x: width - margin - 150,
    y,
    size: fontSize,
  });
  y -= 15;
  page.drawText(`Fecha: ${new Date().toLocaleDateString()}`,
    {
      x: width - margin - 150,
      y,
      size: fontSize,
    }
  );
  y -= 40;

  // --- Tabla de Ítems ---
  const tableTop = y;
  const tableHeaders = ['Descripción', 'Cant.', 'P. Unitario', 'Subtotal'];
  const colX = [margin, width - 200, width - 130, width - margin - 60];

  // Dibujar cabeceras de la tabla
  tableHeaders.forEach((header, i) => {
    page.drawText(header, { x: colX[i], y, font: boldFont, size: fontSize });
  });
  y -= 20;

  // Dibujar ítems
  budget.items.forEach(item => {
    const subtotal = item.qty * item.unitPriceUSD;
    page.drawText(item.description.substring(0, 50), { x: colX[0], y, size: fontSize, font });
    page.drawText(item.qty.toString(), { x: colX[1], y, size: fontSize, font });
    page.drawText(`$${item.unitPriceUSD.toFixed(2)}`, { x: colX[2], y, size: fontSize, font });
    page.drawText(`$${subtotal.toFixed(2)}`, { x: colX[3], y, size: fontSize, font });
    y -= 15;
  });
  y -= 20;

  // --- Totales ---
  const totalUSD = budget.totalUSD;
  const vat = totalUSD * (budget.vatPercentSnapshot ?? 0) / 100;
  const finalTotalUSD = totalUSD + vat;
  const finalTotalBs = finalTotalUSD * (budget.rateSnapshot ?? 1);

  page.drawText(`Subtotal:`, { x: width - margin - 150, y, size: fontSize, font });
  page.drawText(`$${totalUSD.toFixed(2)}`, { x: width - margin - 60, y, size: fontSize, font });
  y -= 15;
  page.drawText(`IVA (${budget.vatPercentSnapshot}%):`, { x: width - margin - 150, y, size: fontSize, font });
  page.drawText(`$${vat.toFixed(2)}`, { x: width - margin - 60, y, size: fontSize, font });
  y -= 20;
  page.drawText(`Total (USD):`, { x: width - margin - 150, y, size: fontSize + 2, font: boldFont });
  page.drawText(`$${finalTotalUSD.toFixed(2)}`, { x: width - margin - 60, y, size: fontSize + 2, font: boldFont });
  y -= 20;
  page.drawText(`Total (Bs.):`, { x: width - margin - 150, y, size: fontSize + 2, font: boldFont });
  page.drawText(`${finalTotalBs.toFixed(2)}`, { x: width - margin - 60, y, size: fontSize + 2, font: boldFont });
  y -= 40;

  // --- Pie de página ---
  // TODO: Usar plantillas por idioma (i18n) para estas notas.
  page.drawText('Validez de la oferta: 15 días. Precios sujetos a cambio sin previo aviso.', {
    x: margin,
    y,
    size: 8,
    color: rgb(0.5, 0.5, 0.5),
  });
  // TODO: Agregar un espacio o imagen para firma digital.

  // 3. Serializar el PDF a bytes
  const pdfBytes = await pdfDoc.save();

  // 4. Devolver la respuesta
  return new NextResponse(pdfBytes, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="presupuesto-${budget.id.substring(0, 8)}.pdf"`,
    },
  });
}
