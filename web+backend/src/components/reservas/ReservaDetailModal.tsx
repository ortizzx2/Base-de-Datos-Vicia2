import { useState } from 'react';
import {
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Gamepad2,
  MapPin,
  Phone,
  User,
} from 'lucide-react';
import { getApiErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { reservasService } from '../../services/reservasService';
import type { Reserva } from '../../types';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  formatTime,
  getSalaNombre,
  getServicioNombre,
  getZonaNombreFromReserva,
} from '../../utils/format';
import { EstadoReservaBadge, OrigenBadge, PendienteRegistroBadge } from '../ui/Badges';
import { Modal } from '../ui/Modal';

interface ReservaDetailModalProps {
  reserva: Reserva | null;
  onClose: () => void;
  onUpdated: (updated: Reserva) => void;
  onRequestCancel: (reserva: Reserva) => void;
}

export function ReservaDetailModal({
  reserva,
  onClose,
  onUpdated,
  onRequestCancel,
}: ReservaDetailModalProps) {
  const toast = useToast();
  const [updatingStatus, setUpdatingStatus] = useState<'CONFIRMADA' | 'COMPLETADA' | null>(null);

  if (!reserva) return null;

  const estadoNorm = reserva.estado.toUpperCase();
  const isPendiente = estadoNorm === 'PENDIENTE';
  const isConfirmada = estadoNorm === 'CONFIRMADA';
  const isCancelada = estadoNorm === 'CANCELADA';
  const isCompletada = estadoNorm === 'COMPLETADA';
  const zonaNombre = getZonaNombreFromReserva(reserva);

  const handleChangeEstado = async (nuevoEstado: 'CONFIRMADA' | 'COMPLETADA', label: string) => {
    setUpdatingStatus(nuevoEstado);
    try {
      const updated = await reservasService.cambiarEstado(reserva.id_reserva, {
        estado: nuevoEstado,
      });
      toast.success(`Reserva ${reserva.codigo_ref} marcada como ${label}.`);
      onUpdated(updated);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo actualizar el estado de la reserva.'));
    } finally {
      setUpdatingStatus(null);
    }
  };

  return (
    <Modal
      open={Boolean(reserva)}
      onClose={onClose}
      title={`Reserva ${reserva.codigo_ref}`}
      subtitle={`Creada el ${formatDateTime(reserva.fecha_creacion)}`}
      size="lg"
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {isPendiente && (
              <button
                type="button"
                disabled={Boolean(updatingStatus)}
                onClick={() => handleChangeEstado('CONFIRMADA', 'Confirmada')}
                className="inline-flex items-center gap-1.5 rounded-control bg-vicia-primary px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-vicia-primary-hover disabled:opacity-50"
              >
                <Check className="h-4 w-4" />
                {updatingStatus === 'CONFIRMADA' ? 'Confirmando...' : 'Confirmar reserva'}
              </button>
            )}
            {isConfirmada && (
              <button
                type="button"
                disabled={Boolean(updatingStatus)}
                onClick={() => handleChangeEstado('COMPLETADA', 'Completada')}
                className="inline-flex items-center gap-1.5 rounded-control bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" />
                {updatingStatus === 'COMPLETADA' ? 'Guardando...' : 'Marcar completada'}
              </button>
            )}
            {!isCancelada && !isCompletada && (
              <button
                type="button"
                disabled={Boolean(updatingStatus)}
                onClick={() => onRequestCancel(reserva)}
                className="inline-flex items-center gap-1.5 rounded-control border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
              >
                <Ban className="h-4 w-4" />
                Cancelar reserva
              </button>
            )}
          </div>
          <button type="button" onClick={onClose} className="vicia-btn-secondary py-2 text-xs">
            Cerrar
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-zinc-50 px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <EstadoReservaBadge estado={reserva.estado} />
            <OrigenBadge origen={reserva.origen} />
          </div>
          <div className="text-right">
            <p className="text-xs text-zinc-500">Precio aplicado</p>
            <p className="text-lg font-extrabold text-vicia-primary">
              {formatCurrency(reserva.precio_aplicado)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-control border border-zinc-200/80 p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-zinc-400">
              Cliente
            </p>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-start gap-2.5">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-vicia-primary" />
                <div>
                  <p className="font-semibold text-zinc-900">{reserva.cliente.nombre}</p>
                  {reserva.cliente.pendiente_registro && (
                    <div className="mt-1">
                      <PendienteRegistroBadge />
                    </div>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-600">
                <Phone className="h-4 w-4 shrink-0 text-zinc-400" />
                <span>{reserva.cliente.telefono || 'Sin teléfono registrado'}</span>
              </div>
              <p className="text-xs text-zinc-400">ID Cliente: #{reserva.cliente.id_usuario}</p>
            </div>
          </div>

          <div className="rounded-control border border-zinc-200/80 p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-zinc-400">
              Sesión y ubicación
            </p>
            <div className="space-y-2.5 text-sm">
              <div className="flex items-start gap-2.5">
                <Gamepad2 className="mt-0.5 h-4 w-4 shrink-0 text-vicia-primary" />
                <div>
                  <p className="font-semibold text-zinc-900">
                    {getServicioNombre(reserva.servicio)}
                  </p>
                  {zonaNombre && <p className="text-xs text-zinc-500">Zona: {zonaNombre}</p>}
                </div>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-700">
                <MapPin className="h-4 w-4 shrink-0 text-zinc-400" />
                <span>{getSalaNombre(reserva.sala)}</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-700">
                <Calendar className="h-4 w-4 shrink-0 text-zinc-400" />
                <span>{formatDate(reserva.inicio)}</span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-700">
                <Clock className="h-4 w-4 shrink-0 text-zinc-400" />
                <span>
                  {formatTime(reserva.inicio)} – {formatTime(reserva.fin)} ({reserva.duracion_aplicada_min} min)
                </span>
              </div>
              <div className="flex items-center gap-2.5 text-zinc-700">
                <CreditCard className="h-4 w-4 shrink-0 text-zinc-400" />
                <span>Importe: {formatCurrency(reserva.precio_aplicado)}</span>
              </div>
            </div>
          </div>
        </div>

        {(isCancelada || reserva.cancelada_en || reserva.motivo_cancelacion) && (
          <div className="rounded-control border border-rose-200 bg-rose-50/60 p-4 text-sm">
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-rose-700">
              Historial de cancelación
            </p>
            <div className="space-y-1 text-rose-900">
              <p>
                <span className="font-semibold">Fecha:</span> {formatDateTime(reserva.cancelada_en)}
              </p>
              {reserva.cancelada_por != null && (
                <p>
                  <span className="font-semibold">Cancelada por (ID usuario):</span> #{reserva.cancelada_por}
                </p>
              )}
              <p>
                <span className="font-semibold">Motivo:</span>{' '}
                {reserva.motivo_cancelacion || 'No especificado'}
              </p>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
