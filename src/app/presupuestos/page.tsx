import Link from 'next/link';

export default function PresupuestosPage() {
  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-2xl font-bold">Listado de Presupuestos</h2>
        <Link href="/presupuestos/nuevo" className="rounded-md bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500">
          Nuevo Presupuesto
        </Link>
      </div>
      <p>Aquí se mostrará una tabla con todos los presupuestos.</p>
      {/* Add budgets table here */}
    </div>
  );
}
