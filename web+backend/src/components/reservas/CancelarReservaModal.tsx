import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { getApiErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { reservasService } from '../../services/reservasService';
import type { Reserva } from '../../types';
import { formatDate, formatTime, getSalaNombre, getServicioNombre } from '../../utils/format';
import { Modal } from '../ui/Modal';

interface CancelarReservaModalProps {
  reserva: Reserva | null;
  onClose: () => void;
  onCancelled: (updated: Reserva) => void;
}

const MOTIVOS_RAPIDOS = [
  'El cliente solicita cancelar por teléfono',
  'No se presenta / aviso de último minuto',
  'Cambio de fecha u horario acordado',
  'Incidencia técnica en sala o equipo',
];

export function CancelarReservaModal({
  reserva,
  onClose,
  onCancelled,
}: CancelarReservaModalProps) {
  const toast = useToast();
  const [motivo, setMotivo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reserva) return;
    if (!motivo.trim()) {
      toast.warning('Debes indicar el motivo de la cancelación.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await reservasService.cancelar(reserva.id_reserva, {
        motivo: motivo.trim(),
      });
      toast.success(`Reserva ${reserva.codigo_ref} cancelada correctamente.`);
      setMotivo('');
      onCancelled(updated);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo cancelar la reserva.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(reserva)}
      onClose={onClose}
      title="Cancelar reserva"
      subtitle={reserva ? `${reserva.codigo_ref} · ${reserva.cliente.nombre}` : undefined}
      size="md"
    >
      {reserva && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-start gap-3 rounded-control border border-rose-200 bg-rose-50/70 p-3.5 text-sm text-rose-900">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold">Esta acción liberará la franja horaria de la sala.</p>
              <p className="mt-0.5 text-xs text-rose-700">
                {getServicioNombre(reserva.servicio)} · {getSalaNombre(reserva.sala)} ·{' '}
                {formatDate(reserva.inicio)} ({formatTime(reserva.inicio)} - {formatTime(reserva.fin)})
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="motivo-cancelacion" className="mb-1.5 block text-sm font-semibold text-zinc-700">
              Motivo de cancelación <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="motivo-cancelacion"
              rows={3}
              required
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej: El cliente avisó por teléfono para cancelar su asistencia..."
              className="vicia-input resize-none"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {MOTIVOS_RAPIDOS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMotivo(m)}
                  className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-600 transition hover:border-vicia-accent hover:bg-vicia-soft hover:text-vicia-primary"
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="vicia-btn-secondary" disabled={submitting}>
              Volver
            </button>
            <button type="submit" className="vicia-btn-danger" disabled={submitting || !motivo.trim()}>
              {submitting ? 'Cancelando...' : 'Confirmar cancelación'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
