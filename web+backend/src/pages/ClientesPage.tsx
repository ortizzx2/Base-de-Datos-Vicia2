import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  History,
  Mail,
  Phone,
  RefreshCw,
  Search,
  UserPlus,
  Users,
} from 'lucide-react';
import { getApiErrorMessage } from '../api/client';
import { NuevaReservaModal } from '../components/reservas/NuevaReservaModal';
import {
  ActivoBadge,
  EstadoReservaBadge,
  OrigenBadge,
  PendienteRegistroBadge,
} from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';
import { EmptyState, LoadingSpinner } from '../components/ui/States';
import { useToast } from '../context/ToastContext';
import { clientesService } from '../services/clientesService';
import { reservasService } from '../services/reservasService';
import type { Reserva, Usuario } from '../types';
import {
  addDays,
  esTelefonoE164Valido,
  formatCurrency,
  formatDate,
  formatTime,
  getInitials,
  getSalaNombre,
  getServicioNombre,
  normalizarTelefonoE164,
  toDateInputValue,
} from '../utils/format';

export function ClientesPage() {
  const toast = useToast();

  const [clientes, setClientes] = useState<Usuario[]>([]);
  const [loading, setLoading] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'pendientes' | 'activos' | 'inactivos'>('todos');

  const [historialCliente, setHistorialCliente] = useState<Usuario | null>(null);
  const [historialReservas, setHistorialReservas] = useState<Reserva[]>([]);
  const [loadingHistorial, setLoadingHistorial] = useState(false);

  const [reservaCliente, setReservaCliente] = useState<Usuario | null>(null);

  const [nuevoOpen, setNuevoOpen] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [nuevoTelefono, setNuevoTelefono] = useState('');
  const [nuevoEmail, setNuevoEmail] = useState('');
  const [creandoCliente, setCreandoCliente] = useState(false);

  const loadClientes = useCallback(async () => {
    setLoading(true);
    try {
      const list = await clientesService.list();
      setClientes(list);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo cargar el listado de clientes.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadClientes();
  }, [loadClientes]);

  const clientesFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return clientes.filter((c) => {
      if (filtroEstado === 'pendientes' && !c.pendiente_registro) return false;
      if (filtroEstado === 'activos' && !c.activo) return false;
      if (filtroEstado === 'inactivos' && c.activo) return false;
      if (!q) return true;
      return (
        c.nombre.toLowerCase().includes(q) ||
        (c.telefono ?? '').toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q)
      );
    });
  }, [clientes, busqueda, filtroEstado]);

  const openHistorial = async (cliente: Usuario) => {
    setHistorialCliente(cliente);
    setHistorialReservas([]);
    setLoadingHistorial(true);
    try {
      const hoy = toDateInputValue();
      // Consulta una ventana de 10 días (desde hace 3 días hasta dentro de 6 días) usando el filtro q del backend
      const list = await reservasService.listRange(addDays(hoy, -3), 10, {
        q: cliente.telefono || cliente.nombre,
        incluir_canceladas: true,
      });
      setHistorialReservas(list.filter((r) => r.cliente.id_usuario === cliente.id_usuario));
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo cargar el historial de reservas.'));
    } finally {
      setLoadingHistorial(false);
    }
  };

  const handleCrearClienteRapido = async (e: React.FormEvent) => {
    e.preventDefault();
    const telNorm = normalizarTelefonoE164(nuevoTelefono);
    if (!nuevoNombre.trim() || !esTelefonoE164Valido(telNorm)) {
      toast.warning('Indica nombre y un teléfono válido en formato E.164 (ej. +34611223344).');
      return;
    }

    setCreandoCliente(true);
    try {
      const creado = await clientesService.createRapido({
        nombre: nuevoNombre.trim(),
        telefono: telNorm,
        email: nuevoEmail.trim() || undefined,
      });
      setClientes((prev) => [creado, ...prev]);
      toast.success(`Cliente "${creado.nombre}" registrado (pendiente de registro en app).`);
      setNuevoNombre('');
      setNuevoTelefono('');
      setNuevoEmail('');
      setNuevoOpen(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo crear el cliente.'));
    } finally {
      setCreandoCliente(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-900">Clientes</h2>
          <p className="text-sm text-zinc-500">
            Directorio de jugadores registrados y fichas rápidas de recepción
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadClientes()}
            className="vicia-btn-secondary py-2 text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => setNuevoOpen(true)}
            className="vicia-btn-primary py-2 text-xs"
          >
            <UserPlus className="h-4 w-4" />
            Alta rápida
          </button>
        </div>
      </div>

      <div className="vicia-card flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar cliente por nombre, teléfono o email..."
            className="vicia-input py-2 pl-10 text-sm"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'todos', label: `Todos (${clientes.length})` },
              {
                key: 'pendientes',
                label: `Pendientes (${clientes.filter((c) => c.pendiente_registro).length})`,
              },
              { key: 'activos', label: 'Activos' },
              { key: 'inactivos', label: 'Inactivos' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFiltroEstado(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                filtroEstado === tab.key
                  ? 'bg-vicia-soft text-vicia-primary ring-1 ring-vicia-accent/40'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="vicia-card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Cargando directorio de clientes..." />
        ) : clientesFiltrados.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No se encontraron clientes"
              description="Prueba con otro término de búsqueda o da de alta un cliente rápido desde recepción."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-100 bg-zinc-50/80 text-xs font-bold uppercase tracking-wider text-zinc-500">
                  <th className="px-5 py-3">Cliente</th>
                  <th className="px-4 py-3">Contacto</th>
                  <th className="px-4 py-3">Estado cuenta</th>
                  <th className="px-4 py-3">Fecha alta</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {clientesFiltrados.map((cli) => (
                  <tr key={cli.id_usuario} className="transition hover:bg-zinc-50/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-vicia-soft text-xs font-bold text-vicia-primary">
                          {getInitials(cli.nombre)}
                        </div>
                        <div>
                          <p className="font-semibold text-zinc-900">{cli.nombre}</p>
                          <p className="text-xs text-zinc-400">ID #{cli.id_usuario}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="space-y-0.5 text-xs text-zinc-600">
                        <p className="flex items-center gap-1.5">
                          <Phone className="h-3.5 w-3.5 text-zinc-400" />
                          {cli.telefono || 'Sin teléfono'}
                        </p>
                        <p className="flex items-center gap-1.5">
                          <Mail className="h-3.5 w-3.5 text-zinc-400" />
                          {cli.email || 'Sin email'}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <ActivoBadge activo={cli.activo} />
                        {cli.pendiente_registro && <PendienteRegistroBadge />}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-zinc-500">
                      {formatDate(cli.fecha_alta)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void openHistorial(cli)}
                          className="vicia-btn-secondary px-3 py-1.5 text-xs"
                        >
                          <History className="h-3.5 w-3.5" />
                          Historial
                        </button>
                        <button
                          type="button"
                          onClick={() => setReservaCliente(cli)}
                          className="vicia-btn-soft px-3 py-1.5 text-xs"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          Nueva reserva
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Historial */}
      <Modal
        open={Boolean(historialCliente)}
        onClose={() => setHistorialCliente(null)}
        title={historialCliente ? `Reservas recientes de ${historialCliente.nombre}` : 'Historial'}
        subtitle="Ventana de 10 días (-3 a +6 días desde hoy)"
        size="lg"
        footer={
          historialCliente && (
            <div className="flex w-full items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const cli = historialCliente;
                  setHistorialCliente(null);
                  setReservaCliente(cli);
                }}
                className="vicia-btn-primary py-2 text-xs"
              >
                <CalendarPlus className="h-4 w-4" />
                Nueva reserva para este cliente
              </button>
              <button
                type="button"
                onClick={() => setHistorialCliente(null)}
                className="vicia-btn-secondary py-2 text-xs"
              >
                Cerrar
              </button>
            </div>
          )
        }
      >
        {loadingHistorial ? (
          <LoadingSpinner label="Buscando reservas del cliente..." />
        ) : historialReservas.length === 0 ? (
          <EmptyState
            icon={<History className="h-6 w-6" />}
            title="Sin reservas en los últimos o próximos días"
            description="No se encontraron reservas de este cliente en la ventana de 10 días."
          />
        ) : (
          <div className="divide-y divide-zinc-100 rounded-control border border-zinc-200/80">
            {historialReservas.map((r) => (
              <div
                key={r.id_reserva}
                className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-vicia-primary">{r.codigo_ref}</span>
                    <EstadoReservaBadge estado={r.estado} />
                    <OrigenBadge origen={r.origen} />
                  </div>
                  <p className="mt-1 font-medium text-zinc-900">
                    {getServicioNombre(r.servicio)} · {getSalaNombre(r.sala)}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {formatDate(r.inicio)} · {formatTime(r.inicio)}–{formatTime(r.fin)}
                  </p>
                </div>
                <p className="font-bold text-zinc-900">{formatCurrency(r.precio_aplicado)}</p>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Modal Alta Rápida */}
      <Modal
        open={nuevoOpen}
        onClose={() => setNuevoOpen(false)}
        title="Alta rápida de cliente"
        subtitle="Crea una ficha sin contraseña en recepción (pendiente_registro: true)"
        size="sm"
      >
        <form onSubmit={handleCrearClienteRapido} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-zinc-700">
              Nombre completo <span className="text-rose-600">*</span>
            </label>
            <input
              type="text"
              required
              value={nuevoNombre}
              onChange={(e) => setNuevoNombre(e.target.value)}
              placeholder="Ej: Joan Vila"
              className="vicia-input"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-zinc-700">
              Teléfono (formato E.164) <span className="text-rose-600">*</span>
            </label>
            <input
              type="tel"
              required
              value={nuevoTelefono}
              onChange={(e) => setNuevoTelefono(e.target.value)}
              placeholder="+34611223344"
              className="vicia-input"
            />
            <p className="mt-1 text-[11px] text-zinc-400">
              Si escribes 9 dígitos españoles (ej. 611223344), añadimos +34 automáticamente.
            </p>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-zinc-700">
              Email (opcional)
            </label>
            <input
              type="email"
              value={nuevoEmail}
              onChange={(e) => setNuevoEmail(e.target.value)}
              placeholder="cliente@email.com"
              className="vicia-input"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setNuevoOpen(false)}
              className="vicia-btn-secondary"
              disabled={creandoCliente}
            >
              Cancelar
            </button>
            <button type="submit" className="vicia-btn-primary" disabled={creandoCliente}>
              {creandoCliente ? 'Guardando...' : 'Crear cliente'}
            </button>
          </div>
        </form>
      </Modal>

      <NuevaReservaModal
        open={Boolean(reservaCliente)}
        onClose={() => setReservaCliente(null)}
        onCreated={() => toast.info('Puedes gestionar la reserva creada desde la Agenda.')}
        initialCliente={reservaCliente}
      />
    </div>
  );
}
