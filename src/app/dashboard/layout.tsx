import Link from "next/link";

const sidebarLinks = [
  { name: "Resumen", href: "/dashboard" },
  { name: "Inventario", href: "/dashboard/inventario" },
  { name: "Presupuestos", href: "/dashboard/presupuestos" },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-screen">
      <aside className="w-64 flex-shrink-0 bg-gray-800 p-4">
        <div className="text-white text-2xl font-bold mb-8">CarpiHogar</div>
        <nav>
          <ul>
            {sidebarLinks.map((link) => (
              <li key={link.name}>
                <Link href={link.href} className="block text-gray-300 hover:bg-gray-700 hover:text-white rounded-md px-3 py-2 text-base font-medium">
                  {link.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <main className="flex-1 p-10">
        {children}
      </main>
    </div>
  )
}