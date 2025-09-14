"use client";

import { useState, useEffect } from "react";
import { Shipment, Truck, Driver, ShipmentStatus } from "@prisma/client";
import axios from "axios";

// Asumo que tienes un componente Toast, si no, puedes usar react-hot-toast o similar
// import { toast } from "sonner";

type ShipmentWithRelations = Shipment & {
  truck: Truck | null;
  driver: Driver | null;
};

interface ShipmentFormProps {
  shipmentToEdit: ShipmentWithRelations | null;
  trucks: Truck[];
  drivers: Driver[];
  projectId: string;
  onClose: () => void;
  onSuccess: (shipment: ShipmentWithRelations) => void;
}

const initialFormData = {
  truckId: "",
  driverId: "",
  pickupAt: "",
  eta: "",
  costUSD: "",
  status: ShipmentStatus.SCHEDULED,
};

export const ShipmentForm = ({
  shipmentToEdit,
  trucks,
  drivers,
  projectId,
  onClose,
  onSuccess,
}: ShipmentFormProps) => {
  const [formData, setFormData] = useState(initialFormData);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (shipmentToEdit) {
      setFormData({
        truckId: shipmentToEdit.truckId || "",
        driverId: shipmentToEdit.driverId || "",
        pickupAt: shipmentToEdit.pickupAt ? new Date(shipmentToEdit.pickupAt).toISOString().slice(0, 16) : "",
        eta: shipmentToEdit.eta ? new Date(shipmentToEdit.eta).toISOString().slice(0, 16) : "",
        costUSD: shipmentToEdit.costUSD?.toString() || "",
        status: shipmentToEdit.status,
      });
    } else {
      setFormData(initialFormData);
    }
  }, [shipmentToEdit]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const dataPayload = {
      ...formData,
      costUSD: formData.costUSD ? parseFloat(formData.costUSD) : undefined,
      truckId: formData.truckId || null,
      driverId: formData.driverId || null,
    };

    try {
      let response;
      if (shipmentToEdit) {
        // TODO: Implementar cálculo de costo de ruta/combustible al actualizar.
        // TODO: Implementar notificaciones (WhatsApp/Email) al cambiar estado.
        response = await axios.patch(`/api/shipments/${shipmentToEdit.id}`, dataPayload);
      } else {
        response = await axios.post(`/api/projects/${projectId}/shipments`, dataPayload);
      }
      
      // Refetch relations for the onSuccess callback
      const finalData = {
        ...response.data,
        truck: trucks.find(t => t.id === response.data.truckId) || null,
        driver: drivers.find(d => d.id === response.data.driverId) || null,
      };

      onSuccess(finalData);

    } catch (error) {
      console.error("Failed to save shipment", error);
      // toast.error("No se pudo guardar el envío.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6 my-4 border border-gray-200 rounded-lg bg-gray-50">
      <h2 className="text-xl font-bold mb-4">
        {shipmentToEdit ? "Editar Envío" : "Nuevo Envío"}
      </h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="truckId" className="block text-sm font-medium text-gray-700">Camión</label>
            <select id="truckId" name="truckId" value={formData.truckId} onChange={handleChange} className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md">
              <option value="">Seleccionar camión</option>
              {trucks.map(truck => (
                <option key={truck.id} value={truck.id}>{truck.plate}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="driverId" className="block text-sm font-medium text-gray-700">Chofer</label>
            <select id="driverId" name="driverId" value={formData.driverId} onChange={handleChange} className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md">
              <option value="">Seleccionar chofer</option>
              {drivers.map(driver => (
                <option key={driver.id} value={driver.id}>{driver.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pickupAt" className="block text-sm font-medium text-gray-700">Fecha y Hora de Salida</label>
            <input type="datetime-local" id="pickupAt" name="pickupAt" value={formData.pickupAt} onChange={handleChange} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
          </div>
          <div>
            <label htmlFor="eta" className="block text-sm font-medium text-gray-700">Fecha y Hora de Llegada (ETA)</label>
            <input type="datetime-local" id="eta" name="eta" value={formData.eta} onChange={handleChange} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
          </div>
          <div>
            <label htmlFor="costUSD" className="block text-sm font-medium text-gray-700">Costo (USD)</label>
            <input type="number" step="0.01" id="costUSD" name="costUSD" value={formData.costUSD} onChange={handleChange} className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm py-2 px-3 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm" />
          </div>
          <div>
            <label htmlFor="status" className="block text-sm font-medium text-gray-700">Estado</label>
            <select id="status" name="status" value={formData.status} onChange={handleChange} className="mt-1 block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md">
              <option value="SCHEDULED">Agendado</option>
              <option value="IN_TRANSIT">En Tránsito</option>
              <option value="ARRIVED">Entregado</option>
            </select>
          </div>
        </div>
        <div className="flex justify-end space-x-3">
          <button type="button" onClick={onClose} disabled={isLoading} className="bg-white py-2 px-4 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
            Cancelar
          </button>
          <button type="submit" disabled={isLoading} className="inline-flex justify-center py-2 px-4 border border-transparent shadow-sm text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500">
            {isLoading ? "Guardando..." : "Guardar Envío"}
          </button>
        </div>
      </form>
    </div>
  );
};
