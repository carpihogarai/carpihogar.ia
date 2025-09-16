import Link from 'next/link';

export default function PresupuestosPage() {
  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Presupuestos</h1>
        <Link href="/dashboard/presupuestos/nuevo" className="rounded-md bg-indigo-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500">
          Nuevo
        </Link>
      </div>
      <div className="p-4 border-2 border-dashed border-gray-200 rounded-lg">
        <p className="text-center text-gray-500">Listado vacío</p>
      </div>
    </div>
  );
}
