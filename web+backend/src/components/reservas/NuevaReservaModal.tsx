import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Check, Clock, Phone, Search, Store, UserPlus, Users } from 'lucide-react';
import { getApiErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { clientesService } from '../../services/clientesService';
import { reservasService } from '../../services/reservasService';
import { serviciosService } from '../../services/serviciosService';
import type { DisponibilidadSala, Reserva, Servicio, Usuario } from '../../types';
import {
  esTelefonoE164Valido,
  formatCurrency,
  formatOrigen,
  formatTime,
  normalizarTelefonoE164,
  toDateInputValue,
} from '../../utils/format';
import { PendienteRegistroBadge } from '../ui/Badges';
import { Modal } from '../ui/Modal';
import { LoadingSpinner } from '../ui/States';

interface NuevaReservaModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (reserva: Reserva) => void;
  initialCliente?: Usuario | null;
  initialServicioId?: number;
  initialSalaId?: number;
  initialFecha?: string;
  initialInicio?: string;
}

export function NuevaReservaModal({
  open,
  onClose,
  onCreated,
  initialCliente = null,
  initialServicioId,
  initialSalaId,
  initialFecha,
  initialInicio,
}: NuevaReservaModalProps) {
  const toast = useToast();

  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [loadingServicios, setLoadingServicios] = useState(false);

  const [idServicio, setIdServicio] = useState<number | ''>('');
  const [fecha, setFecha] = useState<string>(initialFecha || toDateInputValue());
  const [disponibilidad, setDisponibilidad] = useState<DisponibilidadSala[]>([]);
  const [loadingDisp, setLoadingDisp] = useState(false);

  const [selectedSalaId, setSelectedSalaId] = useState<number | null>(null);
  const [selectedInicio, setSelectedInicio] = useState<string>('');
  const [origen, setOrigen] = useState<'RECEPCION' | 'TELEFONO'>('RECEPCION');

  // Cliente existente vs rápido
  const [modoCliente, setModoCliente] = useState<'existente' | 'rapido'>('existente');
  const [clientes, setClientes] = useState<Usuario[]>([]);
  const [busquedaCliente, setBusquedaCliente] = useState('');
  const [selectedCliente, setSelectedCliente] = useState<Usuario | null>(null);

  const [rapidoNombre, setRapidoNombre] = useState('');
  const [rapidoTelefono, setRapidoTelefono] = useState('');

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;

    setFecha(initialFecha || toDateInputValue());
    setSelectedSalaId(initialSalaId ?? null);
    setSelectedInicio(initialInicio ?? '');
    setSelectedCliente(initialCliente ?? null);
    setModoCliente('existente');
    setBusquedaCliente('');
    setRapidoNombre('');
    setRapidoTelefono('');
    setOrigen('RECEPCION');

    let cancelled = false;
    const loadInitial = async () => {
      setLoadingServicios(true);
      try {
        const [servList, cliList] = await Promise.all([
          serviciosService.list({ incluirInactivos: false }),
          clientesService.list().catch(() => [] as Usuario[]),
        ]);
        if (cancelled) return;
        setServicios(servList);
        setClientes(cliList);

        if (initialServicioId && servList.some((s) => s.id_servicio === initialServicioId)) {
          setIdServicio(initialServicioId);
        } else if (servList.length > 0) {
          setIdServicio(servList[0].id_servicio);
        } else {
          setIdServicio('');
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(getApiErrorMessage(err, 'No se pudieron cargar los servicios.'));
        }
      } finally {
        if (!cancelled) setLoadingServicios(false);
      }
    };

    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [open, initialCliente, initialFecha, initialInicio, initialSalaId, initialServicioId, toast]);

  useEffect(() => {
    if (!open || !idServicio || !fecha) {
      setDisponibilidad([]);
      return;
    }

    let cancelled = false;
    const loadDisp = async () => {
      setLoadingDisp(true);
      try {
        const data = await serviciosService.getDisponibilidad(Number(idServicio), fecha);
        if (!cancelled) {
          setDisponibilidad(data);
        }
      } catch (err) {
        if (!cancelled) {
          setDisponibilidad([]);
          toast.error(getApiErrorMessage(err, 'No se pudo consultar la disponibilidad.'));
        }
      } finally {
        if (!cancelled) setLoadingDisp(false);
      }
    };

    void loadDisp();
    return () => {
      cancelled = true;
    };
  }, [open, idServicio, fecha, toast]);

  const servicioActual = useMemo(
    () => servicios.find((s) => s.id_servicio === Number(idServicio)),
    [servicios, idServicio],
  );

  const clientesFiltrados = useMemo(() => {
    const q = busquedaCliente.trim().toLowerCase();
    if (!q) return clientes.slice(0, 6);
    return clientes
      .filter(
        (c) =>
          c.nombre.toLowerCase().includes(q) ||
          (c.telefono ?? '').toLowerCase().includes(q) ||
          (c.email ?? '').toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [clientes, busquedaCliente]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!idServicio || !selectedSalaId || !selectedInicio) {
      toast.warning('Selecciona un servicio, sala y franja horaria libre.');
      return;
    }

    if (modoCliente === 'existente' && !selectedCliente) {
      toast.warning('Selecciona un cliente existente o cambia a "Cliente rápido".');
      return;
    }

    let idUsuarioFinal = selectedCliente?.id_usuario;

    if (modoCliente === 'rapido') {
      const telNorm = normalizarTelefonoE164(rapidoTelefono);
      if (!rapidoNombre.trim() || !esTelefonoE164Valido(telNorm)) {
        toast.warning('Introduce un nombre y un teléfono válido en formato E.164 (ej. +34611223344).');
        return;
      }

      setSubmitting(true);
      try {
        const creado = await clientesService.createRapido({
          nombre: rapidoNombre.trim(),
          telefono: telNorm,
        });
        idUsuarioFinal = creado.id_usuario;
      } catch (err) {
        toast.error(getApiErrorMessage(err, 'No se pudo crear el cliente rápido.'));
        setSubmitting(false);
        return;
      }
    } else {
      setSubmitting(true);
    }

    try {
      const nueva = await reservasService.create({
        id_servicio: Number(idServicio),
        id_sala: selectedSalaId,
        inicio: selectedInicio,
        id_usuario: idUsuarioFinal,
        origen,
      });

      toast.success(`Reserva ${nueva.codigo_ref} creada y confirmada.`);
      onCreated(nueva);
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo crear la reserva.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Nueva reserva (Recepción / Teléfono)"
      subtitle="Consulta disponibilidad en tiempo real y crea la reserva directamente confirmada"
      size="xl"
    >
      {loadingServicios ? (
        <LoadingSpinner label="Cargando servicios disponibles..." />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="md:col-span-2">
              <label className="mb-1.5 block text-sm font-semibold text-zinc-700">Servicio</label>
              <select
                value={idServicio}
                onChange={(e) => {
                  setIdServicio(e.target.value ? Number(e.target.value) : '');
                  setSelectedSalaId(null);
                  setSelectedInicio('');
                }}
                className="vicia-input"
                required
              >
                <option value="">Selecciona un servicio...</option>
                {servicios.map((s) => (
                  <option key={s.id_servicio} value={s.id_servicio}>
                    [{s.zona}] {s.nombre} · {s.duracion_min} min · {formatCurrency(s.precio_orientativo)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-sm font-semibold text-zinc-700">Fecha</label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="date"
                  value={fecha}
                  onChange={(e) => {
                    setFecha(e.target.value);
                    setSelectedInicio('');
                  }}
                  className="vicia-input pl-10"
                  required
                />
              </div>
            </div>
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="text-sm font-semibold text-zinc-700">
                Sala y franja horaria disponible
              </label>
              {servicioActual && (
                <span className="text-xs font-medium text-vicia-primary">
                  Duración: {servicioActual.duracion_min} min · Precio:{' '}
                  {formatCurrency(servicioActual.precio_orientativo)}
                </span>
              )}
            </div>

            {loadingDisp ? (
              <div className="rounded-control border border-zinc-200 p-6">
                <LoadingSpinner label="Consultando disponibilidad de salas..." />
              </div>
            ) : disponibilidad.length === 0 ? (
              <div className="rounded-control border border-dashed border-zinc-200 bg-zinc-50 p-5 text-center text-sm text-zinc-500">
                No hay franjas disponibles para el servicio y fecha seleccionados.
              </div>
            ) : (
              <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                {disponibilidad.map((disp) => (
                  <div
                    key={disp.id_sala}
                    className="rounded-control border border-zinc-200/90 bg-zinc-50/50 p-3.5"
                  >
                    <p className="mb-2.5 text-sm font-bold text-zinc-800">{disp.sala}</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                      {disp.franjas.map((franja) => {
                        const isSelected =
                          selectedSalaId === disp.id_sala && selectedInicio === franja.inicio;
                        return (
                          <button
                            key={`${disp.id_sala}-${franja.inicio}`}
                            type="button"
                            disabled={!franja.libre}
                            title={
                              franja.libre
                                ? `Seleccionar ${formatTime(franja.inicio)} - ${formatTime(franja.fin)}`
                                : `Ocupada (${formatOrigen(franja.ocupada_por)})`
                            }
                            onClick={() => {
                              setSelectedSalaId(disp.id_sala);
                              setSelectedInicio(franja.inicio);
                            }}
                            className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                              !franja.libre
                                ? 'cursor-not-allowed border-zinc-200 bg-zinc-100 text-zinc-400'
                                : isSelected
                                  ? 'border-vicia-primary bg-vicia-primary text-white shadow-sm'
                                  : 'border-zinc-200 bg-white text-zinc-800 hover:border-vicia-accent hover:bg-vicia-soft hover:text-vicia-primary'
                            }`}
                          >
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatTime(franja.inicio)}
                            </span>
                            <span className="mt-0.5 max-w-full truncate text-[10px] font-normal opacity-80">
                              {franja.libre ? 'Libre' : formatOrigen(franja.ocupada_por)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 border-t border-zinc-100 pt-5 md:grid-cols-3">
            <div>
              <label className="mb-2 block text-sm font-semibold text-zinc-700">
                Canal / Origen
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOrigen('RECEPCION')}
                  className={`flex items-center justify-center gap-1.5 rounded-control border px-3 py-2.5 text-xs font-semibold transition ${
                    origen === 'RECEPCION'
                      ? 'border-vicia-primary bg-vicia-soft text-vicia-primary'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                  }`}
                >
                  <Store className="h-4 w-4" />
                  Recepción
                </button>
                <button
                  type="button"
                  onClick={() => setOrigen('TELEFONO')}
                  className={`flex items-center justify-center gap-1.5 rounded-control border px-3 py-2.5 text-xs font-semibold transition ${
                    origen === 'TELEFONO'
                      ? 'border-vicia-primary bg-vicia-soft text-vicia-primary'
                      : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                  }`}
                >
                  <Phone className="h-4 w-4" />
                  Teléfono
                </button>
              </div>
            </div>

            <div className="md:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <label className="text-sm font-semibold text-zinc-700">Cliente</label>
                <div className="inline-flex rounded-lg bg-zinc-100 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setModoCliente('existente')}
                    className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                      modoCliente === 'existente'
                        ? 'bg-white text-vicia-primary shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    Existente
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoCliente('rapido')}
                    className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                      modoCliente === 'rapido'
                        ? 'bg-white text-vicia-primary shadow-sm'
                        : 'text-zinc-600 hover:text-zinc-900'
                    }`}
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Cliente rápido
                  </button>
                </div>
              </div>

              {modoCliente === 'existente' ? (
                <div className="space-y-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={busquedaCliente}
                      onChange={(e) => setBusquedaCliente(e.target.value)}
                      placeholder="Buscar por nombre, teléfono o email..."
                      className="vicia-input pl-10"
                    />
                  </div>

                  {selectedCliente && (
                    <div className="flex items-center justify-between rounded-control border border-vicia-accent/40 bg-vicia-soft/60 px-3.5 py-2 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <Check className="h-4 w-4 text-vicia-primary" />
                        <span className="font-semibold text-zinc-900">{selectedCliente.nombre}</span>
                        <span className="text-xs text-zinc-500">
                          {selectedCliente.telefono || selectedCliente.email}
                        </span>
                        {selectedCliente.pendiente_registro && <PendienteRegistroBadge />}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedCliente(null)}
                        className="text-xs font-semibold text-vicia-primary hover:underline"
                      >
                        Cambiar
                      </button>
                    </div>
                  )}

                  {!selectedCliente && (
                    <div className="max-h-40 divide-y divide-zinc-100 overflow-y-auto rounded-control border border-zinc-200 bg-white">
                      {clientesFiltrados.length === 0 ? (
                        <p className="p-3 text-center text-xs text-zinc-500">
                          No se encontraron clientes. Usa la pestaña &ldquo;Cliente rápido&rdquo;.
                        </p>
                      ) : (
                        clientesFiltrados.map((cli) => (
                          <button
                            key={cli.id_usuario}
                            type="button"
                            onClick={() => setSelectedCliente(cli)}
                            className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm transition hover:bg-vicia-soft/50"
                          >
                            <div>
                              <p className="font-semibold text-zinc-900">{cli.nombre}</p>
                              <p className="text-xs text-zinc-500">
                                {cli.telefono} {cli.email ? `· ${cli.email}` : ''}
                              </p>
                            </div>
                            {cli.pendiente_registro && <PendienteRegistroBadge />}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <input
                      type="text"
                      value={rapidoNombre}
                      onChange={(e) => setRapidoNombre(e.target.value)}
                      placeholder="Nombre completo del cliente"
                      className="vicia-input"
                      required={modoCliente === 'rapido'}
                    />
                  </div>
                  <div>
                    <input
                      type="tel"
                      value={rapidoTelefono}
                      onChange={(e) => setRapidoTelefono(e.target.value)}
                      placeholder="+34611223344 (o 9 dígitos)"
                      className="vicia-input"
                      required={modoCliente === 'rapido'}
                    />
                  </div>
                  <p className="text-xs text-zinc-500 sm:col-span-2">
                    Se dará de alta en <code>POST /usuarios</code> con formato E.164 y marcado como{' '}
                    <strong>pendiente de registro</strong>.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-zinc-100 pt-4">
            <button type="button" onClick={onClose} className="vicia-btn-secondary" disabled={submitting}>
              Cancelar
            </button>
            <button
              type="submit"
              disabled={submitting || !selectedSalaId || !selectedInicio}
              className="vicia-btn-primary"
            >
              {submitting ? 'Creando reserva...' : 'Confirmar reserva'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
