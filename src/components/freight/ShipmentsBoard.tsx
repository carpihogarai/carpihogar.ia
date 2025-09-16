"use client";

import { useState } from "react";
import { Shipment, Truck, Driver, ShipmentStatus } from "@prisma/client";
import { ShipmentForm } from "./ShipmentForm";
import { PlusCircle, Trash2, Edit } from "lucide-react";
import axios from "axios";
import { useRouter } from "next/navigation";

// Asumo que tienes un componente Toast, si no, puedes usar react-hot-toast o similar
// import { toast } from "sonner";

type ShipmentWithRelations = Shipment & {
  truck: Truck | null;
  driver: Driver | null;
};

interface ShipmentsBoardProps {
  initialShipments: ShipmentWithRelations[];
  trucks: Truck[];
  drivers: Driver[];
  projectId: string;
}

export const ShipmentsBoard = ({
  initialShipments,
  trucks,
  drivers,
  projectId,
}: ShipmentsBoardProps) => {
  const [shipments, setShipments] =
    useState<ShipmentWithRelations[]>(initialShipments);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedShipment, setSelectedShipment] =
    useState<ShipmentWithRelations | null>(null);
  
  const router = useRouter();

  const handleFormSuccess = (newOrUpdatedShipment: ShipmentWithRelations) => {
    const existingIndex = shipments.findIndex(s => s.id === newOrUpdatedShipment.id);
    if (existingIndex !== -1) {
      const updatedShipments = [...shipments];
      updatedShipments[existingIndex] = newOrUpdatedShipment;
      setShipments(updatedShipments);
      // toast.success("Envío actualizado con éxito");
    } else {
      setShipments([...shipments, newOrUpdatedShipment]);
      // toast.success("Envío creado con éxito");
    }
    setIsFormOpen(false);
    setSelectedShipment(null);
    router.refresh(); // For server component to refetch
  };

  const handleStatusChange = async (shipmentId: string, status: ShipmentStatus) => {
    try {
      const response = await axios.patch(`/api/shipments/${shipmentId}`, { status });
      handleFormSuccess(response.data);
      // toast.success("Estado del envío actualizado.");
    } catch (error) {
      console.error(error);
      // toast.error("Error al actualizar el estado.");
    }
  };

  const handleDelete = async (shipmentId: string) => {
    if (confirm("¿Estás seguro de que quieres eliminar este envío?")) {
      try {
        await axios.delete(`/api/shipments/${shipmentId}`);
        setShipments(shipments.filter(s => s.id !== shipmentId));
        // toast.success("Envío eliminado.");
      } catch (error) {
        console.error(error);
        // toast.error("Error al eliminar el envío.");
      }
    }
  };

  const openCreateForm = () => {
    setSelectedShipment(null);
    setIsFormOpen(true);
  };

  const openEditForm = (shipment: ShipmentWithRelations) => {
    setSelectedShipment(shipment);
    setIsFormOpen(true);
  };

  const getAgendaDays = () => {
    const days = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (let i = -3; i <= 3; i++) {
      const date = new Date(today);
      date.setDate(today.getDate() + i);
      days.push(date);
    }
    return days;
  };

  const agendaDays = getAgendaDays();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return (
    <div className="space-y-8">
      <div className="flex justify-end">
        <button
          onClick={openCreateForm}
          className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        >
          <PlusCircle className="mr-2 h-5 w-5" />
          Agendar Envío
        </button>
      </div>

      {isFormOpen && (
        <ShipmentForm
          shipmentToEdit={selectedShipment}
          trucks={trucks}
          drivers={drivers}
          projectId={projectId}
          onClose={() => setIsFormOpen(false)}
          onSuccess={handleFormSuccess}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-7 gap-4">
        {agendaDays.map(day => {
          const dayShipments = shipments.filter(s => {
            if (!s.pickupAt) return false;
            const pickupDate = new Date(s.pickupAt);
            pickupDate.setHours(0,0,0,0);
            return pickupDate.getTime() === day.getTime();
          });

          const isToday = day.getTime() === today.getTime();

          return (
            <div key={day.toISOString()} className={`p-3 rounded-lg ${isToday ? 'bg-blue-50' : 'bg-gray-50'}`}>
              <h3 className={`font-bold text-center ${isToday ? 'text-blue-700' : 'text-gray-700'}`}>
                {day.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' })}
              </h3>
              <div className="space-y-3 mt-3">
                {dayShipments.map(shipment => (
                  <div key={shipment.id} className="bg-white p-3 rounded-md shadow-sm border border-gray-200">
                    <div className="flex justify-between items-start">
                      <p className="text-xs font-semibold text-gray-500">
                        {shipment.truck?.plate || 'N/A'}
                      </p>
                      <select
                        value={shipment.status}
                        onChange={(e) => handleStatusChange(shipment.id, e.target.value as ShipmentStatus)}
                        className="text-xs rounded border-gray-300 focus:ring-blue-500 focus:border-blue-500"
                      >
                        <option value="SCHEDULED">Agendado</option>
                        <option value="IN_TRANSIT">En Tránsito</option>
                        <option value="ARRIVED">Entregado</option>
                      </select>
                    </div>
                    <p className="text-sm font-medium text-gray-800 mt-1">
                      {shipment.driver?.name || 'Sin chofer'}
                    </p>
                    <div className="text-xs text-gray-600 mt-2 space-y-1">
                      <p><strong>Salida:</strong> {shipment.pickupAt ? new Date(shipment.pickupAt).toLocaleString('es-ES') : 'N/D'}</p>
                      <p><strong>Llegada:</strong> {shipment.eta ? new Date(shipment.eta).toLocaleString('es-ES') : 'N/D'}</p>
                    </div>
                    <div className="flex items-center justify-end space-x-2 mt-3">
                       <button onClick={() => openEditForm(shipment)} className="text-gray-400 hover:text-blue-600">
                          <Edit className="h-4 w-4" />
                       </button>
                       <button onClick={() => handleDelete(shipment.id)} className="text-gray-400 hover:text-red-600">
                          <Trash2 className="h-4 w-4" />
                       </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
