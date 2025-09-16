// src/app/dashboard/inventario/import/page.tsx
"use client"

import { useState, DragEvent, ChangeEvent } from "react"
import { PageHeader } from "@/components/dashboard/PageHeader"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { useToast } from "@/components/ui/toast"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { UploadCloud, File as FileIcon, X } from "lucide-react"
import { cn } from "@/lib/utils"

interface ImportResult {
  created: number
  updated: number
  movements: number
  errors: { row: number; message: string }[]
}

export default function ImportInventoryPage() {
  const [file, setFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const addToast = useToast()

  const handleFile = (selectedFile: File | undefined) => {
    if (selectedFile) {
      if (selectedFile.type !== "text/csv") {
        addToast({ title: "Tipo de archivo inválido", description: "Por favor, selecciona un archivo .csv", type: "warning" })
        return
      }
      setFile(selectedFile)
      setResult(null)
    }
  }

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault() // Necesario para que onDrop funcione
  }

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    handleFile(e.dataTransfer.files[0])
  }

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFile(e.target.files?.[0])
  }

  const handleSubmit = async () => {
    if (!file) {
      addToast({ title: "Sin archivo", description: "Por favor, selecciona un archivo CSV.", type: "warning" })
      return
    }

    setIsLoading(true)
    setResult(null)
    const formData = new FormData()
    formData.append("file", file)

    try {
      const response = await fetch("/api/inventario/import", {
        method: "POST",
        body: formData,
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.message || "Error al importar el archivo.")
      }

      setResult(data)
      addToast({ title: "Importación completada", description: "El archivo ha sido procesado.", type: "success" })
    } catch (error: any) {
      addToast({ title: "Error de importación", description: error.message, type: "error" })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Importar Inventario" description="Sube un archivo CSV para actualizar el inventario masivamente." />
      
      <Card className="bg-blue-50 border-blue-200">
        <CardHeader>
            <CardTitle className="text-blue-900">Formato del Archivo CSV</CardTitle>
        </CardHeader>
        <CardContent>
            <p className="text-sm text-blue-800">
                Asegúrate de que tu archivo CSV tenga las siguientes cabeceras exactas en la primera fila:
            </p>
            <code className="mt-2 block rounded bg-blue-100 px-2 py-1 text-sm font-mono text-blue-900">
                code,name,priceUSD,stockUnit,quantity,category
            </code>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Subir Archivo</CardTitle>
            <CardDescription>Arrastra un archivo o selecciónalo desde tu equipo.</CardDescription>
          </CardHeader>
          <CardContent>
            <div
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              className={cn(
                "flex flex-col items-center justify-center w-full p-8 border-2 border-dashed rounded-lg cursor-pointer transition-colors",
                isDragging ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"
              )}
            >
              {file ? (
                <div className="text-center">
                  <FileIcon className="mx-auto h-12 w-12 text-gray-500" />
                  <p className="mt-2 font-semibold">{file.name}</p>
                  <p className="text-xs text-gray-500">{(file.size / 1024).toFixed(2)} KB</p>
                  <Button variant="ghost" size="sm" className="mt-2" onClick={() => setFile(null)}>
                    <X className="mr-2 h-4 w-4" />
                    Quitar archivo
                  </Button>
                </div>
              ) : (
                <div className="text-center">
                  <UploadCloud className="mx-auto h-12 w-12 text-gray-400" />
                  <p className="mt-2 text-sm text-gray-600">
                    <span className="font-semibold">Arrastra y suelta</span> tu archivo aquí
                  </p>
                  <p className="my-2 text-xs text-gray-500">o</p>
                  <Button asChild variant="outline">
                    <label htmlFor="csv-file">
                      Seleccionar archivo
                      <Input id="csv-file" type="file" accept=".csv" className="sr-only" onChange={handleFileChange} />
                    </label>
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
          <CardFooter>
            <Button onClick={handleSubmit} disabled={!file || isLoading} className="w-full">
              {isLoading ? "Procesando..." : "Importar y Actualizar Inventario"}
            </Button>
          </CardFooter>
        </Card>

        {result && (
          <Card>
            <CardHeader>
              <CardTitle>Resultados de la Importación</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold">{result.created}</p>
                  <p className="text-sm text-muted-foreground">Creados</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{result.updated}</p>
                  <p className="text-sm text-muted-foreground">Actualizados</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{result.movements}</p>
                  <p className="text-sm text-muted-foreground">Movimientos</p>
                </div>
              </div>
              {result.errors.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-semibold">
                    Errores encontrados ({result.errors.length})
                  </h4>
                  <div className="h-64 overflow-auto rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[80px]">Fila</TableHead>
                          <TableHead>Mensaje</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {result.errors.map((error, index) => (
                          <TableRow key={index}>
                            <TableCell className="font-medium">{error.row}</TableCell>
                            <TableCell className="text-xs text-destructive">{error.message}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}
