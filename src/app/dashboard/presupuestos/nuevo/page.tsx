// src/app/dashboard/presupuestos/nuevo/page.tsx
"use client"

import { useState, useEffect, useCallback } from "react"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/dashboard/PageHeader"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { useToast } from "@/components/ui/toast"
import { PlusCircle, Trash2, Loader2 } from "lucide-react"

// Interfaces para tipado estricto
interface BudgetItem {
  id: string; // ID para el key de React
  productId?: string; // ID del producto del inventario (opcional)
  description: string;
  quantity: number;
  unit: string;
  priceUSD: number;
}

interface ProductSearchResult {
  id: string;
  code: string;
  name: string;
  priceUSD: number;
  stock: number;
  stockUnit: string;
}

export default function NewBudgetPage() {
  const router = useRouter()
  const addToast = useToast()
  
  // Estados del componente
  const [items, setItems] = useState<BudgetItem[]>([])
  const [isSaving, setIsSaving] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<ProductSearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)

  // Debounce para la búsqueda
  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([])
      return
    }

    const debounceTimer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const response = await fetch(`/api/inventario/search?q=${searchQuery}`)
        if (!response.ok) throw new Error("Error en la búsqueda")
        const data: ProductSearchResult[] = await response.json()
        setSearchResults(data)
      } catch (error) {
        console.error("Failed to fetch search results:", error)
        setSearchResults([])
      } finally {
        setIsSearching(false)
      }
    }, 300)

    return () => clearTimeout(debounceTimer)
  }, [searchQuery])

  // Handlers para la tabla de ítems
  const handleItemChange = (id: string, field: keyof BudgetItem, value: string | number) => {
    setItems((prevItems) =>
      prevItems.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      )
    )
  }

  const addEmptyItem = () => {
    setItems([
      ...items,
      { id: crypto.randomUUID(), description: "", quantity: 1, unit: "und", priceUSD: 0 },
    ])
  }

  const removeItem = (id: string) => {
    setItems(items.filter((item) => item.id !== id))
  }

  // Handler para seleccionar un producto del autocompletado
  const handleProductSelect = (product: ProductSearchResult) => {
    setItems([
      ...items,
      {
        id: crypto.randomUUID(),
        productId: product.id,
        description: product.name,
        quantity: 1,
        unit: product.stockUnit,
        priceUSD: product.priceUSD,
      },
    ])
    setSearchQuery("")
    setSearchResults([])
  }

  // Cálculo del total
  const total = items.reduce((acc, item) => acc + item.quantity * item.priceUSD, 0)

  // Handler para guardar el presupuesto
  const handleSubmit = async () => {
    if (items.length === 0) {
      addToast({ title: "Presupuesto vacío", description: "Agrega al menos un ítem.", type: "warning" })
      return
    }
    setIsSaving(true)
    const budgetData = {
      items: items.map(({ productId, description, quantity, unit, priceUSD }) => ({
        productId,
        description,
        qty: quantity,
        unit,
        priceUSD,
      })),
    }

    try {
      const response = await fetch("/api/budgets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(budgetData),
      })

      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.message || "Error al guardar el presupuesto.")
      }

      addToast({
        title: "Éxito",
        description: `Presupuesto #${result.id} creado.`,
        type: "success",
      })
      router.push("/dashboard/presupuestos")
    } catch (error: any) {
      addToast({ title: "Error", description: error.message, type: "error" })
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Nuevo Presupuesto"
        description="Busca productos en tu inventario o agrégalos manualmente."
        actions={
          <Button onClick={handleSubmit} disabled={isSaving || items.length === 0}>
            {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {isSaving ? "Guardando..." : "Guardar Presupuesto"}
          </Button>
        }
      />

      {/* Sección de Búsqueda y Autocompletado */}
      <div className="relative">
        <Input
          placeholder="Buscar producto por código o nombre..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="mb-2"
        />
        {searchQuery.length > 1 && (
          <div className="absolute z-10 w-full rounded-md border bg-background shadow-lg">
            {isSearching ? (
              <div className="p-4 text-center text-sm text-muted-foreground">Buscando...</div>
            ) : searchResults.length > 0 ? (
              <ul className="max-h-60 overflow-y-auto">
                {searchResults.map((product) => (
                  <li
                    key={product.id}
                    onClick={() => handleProductSelect(product)}
                    className="cursor-pointer p-3 hover:bg-muted"
                  >
                    <p className="font-semibold">{product.code} - {product.name}</p>
                    <p className="text-sm text-muted-foreground">
                      Stock: {product.stock} {product.stockUnit} | Precio: ${product.priceUSD.toFixed(2)}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="p-4 text-center text-sm text-muted-foreground">No se encontraron productos.</div>
            )}
          </div>
        )}
      </div>

      {/* Tabla de Ítems del Presupuesto */}
      <Card>
        <CardHeader>
          <CardTitle>Ítems del Presupuesto</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50%]">Descripción</TableHead>
                  <TableHead>Cantidad</TableHead>
                  <TableHead>Unidad</TableHead>
                  <TableHead>Precio USD</TableHead>
                  <TableHead>Subtotal</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.length > 0 ? (
                  items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <Input
                          value={item.description}
                          onChange={(e) => handleItemChange(item.id, "description", e.target.value)}
                          placeholder="Descripción del producto o servicio"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          value={item.quantity}
                          onChange={(e) => handleItemChange(item.id, "quantity", parseFloat(e.target.value) || 0)}
                          className="w-24"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          value={item.unit}
                          onChange={(e) => handleItemChange(item.id, "unit", e.target.value)}
                          className="w-20"
                        />
                      </TableCell>
                      <TableCell>
                        <Input
                          type="number"
                          step="0.01"
                          value={item.priceUSD}
                          onChange={(e) => handleItemChange(item.id, "priceUSD", parseFloat(e.target.value) || 0)}
                          className="w-28"
                        />
                      </TableCell>
                      <TableCell className="font-medium">
                        ${(item.quantity * item.priceUSD).toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" onClick={() => removeItem(item.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      Aún no hay ítems en el presupuesto.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
          <Button onClick={addEmptyItem} variant="outline" size="sm" className="mt-4">
            <PlusCircle className="mr-2 h-4 w-4" />
            Agregar Fila Manualmente
          </Button>
        </CardContent>
        {items.length > 0 && (
          <CardFooter className="flex justify-end">
            <div className="text-right">
              <p className="text-muted-foreground">Total</p>
              <p className="text-2xl font-bold">${total.toFixed(2)}</p>
            </div>
          </CardFooter>
        )}
      </Card>
    </div>
  )
}