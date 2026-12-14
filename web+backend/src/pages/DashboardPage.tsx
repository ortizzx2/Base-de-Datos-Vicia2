import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Ban,
  CalendarCheck,
  CalendarClock,
  CheckCircle2,
  Clock,
  Euro,
  Eye,
  Gamepad2,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { getApiErrorMessage } from '../api/client';
import { CancelarReservaModal } from '../components/reservas/CancelarReservaModal';
import { ReservaDetailModal } from '../components/reservas/ReservaDetailModal';
import { EstadoReservaBadge, OrigenBadge, PendienteRegistroBadge } from '../components/ui/Badges';
import { EmptyState, SkeletonCard } from '../components/ui/States';
import { useToast } from '../context/ToastContext';
import { reservasService } from '../services/reservasService';
import { serviciosService } from '../services/serviciosService';
import type { Reserva, Servicio } from '../types';
import {
  formatCurrency,
  formatTime,
  getSalaId,
  getSalaNombre,
  getServicioNombre,
  toDateInputValue,
} from '../utils/format';

const TOTAL_SLOTS_DIA = 6; // 16:00 a 22:00h (6 franjas de 1h)

export function DashboardPage() {
  const toast = useToast();
  const hoy = toDateInputValue();

  const [reservasHoy, setReservasHoy] = useState<Reserva[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [loading, setLoading] = useState(true);

  const [detailReserva, setDetailReserva] = useState<Reserva | null>(null);
  const [cancelReserva, setCancelReserva] = useState<Reserva | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [resList, servList] = await Promise.all([
        reservasService.list({ fecha: hoy, incluir_canceladas: true }),
        serviciosService.list({ incluirInactivos: false }),
      ]);
      setReservasHoy(resList);
      setServicios(servList);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo cargar el resumen diario.'));
    } finally {
      setLoading(false);
    }
  }, [hoy, toast]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const kpis = useMemo(() => {
    const total = reservasHoy.length;
    const confirmadas = reservasHoy.filter((r) =>
      ['CONFIRMADA', 'PENDIENTE'].includes(r.estado.toUpperCase()),
    ).length;
    const completadas = reservasHoy.filter((r) => r.estado.toUpperCase() === 'COMPLETADA').length;
    const canceladas = reservasHoy.filter((r) => r.estado.toUpperCase() === 'CANCELADA').length;
    const ingresos = reservasHoy
      .filter((r) => r.estado.toUpperCase() !== 'CANCELADA')
      .reduce((acc, r) => acc + Number(r.precio_aplicado || 0), 0);

    return { total, confirmadas, completadas, canceladas, ingresos };
  }, [reservasHoy]);

  const proximasSesiones = useMemo(() => {
    return [...reservasHoy].sort((a, b) => a.inicio.localeCompare(b.inicio));
  }, [reservasHoy]);

  // Ocupación por sala/zona basada en servicios activos + reservas activas de hoy
  const ocupacionSalas = useMemo(() => {
    const map = new Map<
      number,
      { id_sala: number; nombre: string; zona: string; reservasActivas: number }
    >();

    servicios.forEach((s) => {
      s.salas.forEach((sala) => {
        if (!map.has(sala.id_sala)) {
          map.set(sala.id_sala, {
            id_sala: sala.id_sala,
            nombre: sala.nombre,
            zona: s.zona,
            reservasActivas: 0,
          });
        }
      });
    });

    reservasHoy.forEach((r) => {
      if (r.estado.toUpperCase() === 'CANCELADA') return;
      const salaId = getSalaId(r.sala);
      if (salaId && map.has(salaId)) {
        map.get(salaId)!.reservasActivas += 1;
      }
    });

    return Array.from(map.values());
  }, [servicios, reservasHoy]);

  const handleReservaUpdated = (updated: Reserva) => {
    setReservasHoy((prev) =>
      prev.map((r) => (r.id_reserva === updated.id_reserva ? updated : r)),
    );
    setDetailReserva((curr) => (curr?.id_reserva === updated.id_reserva ? updated : curr));
    setCancelReserva(null);
  };

  return (
    <div className="space-y-6">
      {/* Cabecera de acciones */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-900">Resumen del día</h2>
          <p className="text-sm text-zinc-500">
            Actividad de hoy en recepción y ocupación de salas (16:00 – 22:00h)
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="vicia-btn-secondary py-2 text-xs"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {/* KPIs del día */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonCard key={i} rows={2} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <div className="vicia-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Reservas hoy
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-vicia-soft text-vicia-primary">
                <CalendarClock className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-zinc-900">{kpis.total}</p>
            <p className="mt-1 text-xs text-zinc-500">Total registradas hoy</p>
          </div>

          <div className="vicia-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Confirmadas
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <CalendarCheck className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-zinc-900">{kpis.confirmadas}</p>
            <p className="mt-1 text-xs text-zinc-500">Pendientes o en curso</p>
          </div>

          <div className="vicia-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Completadas
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-zinc-900">{kpis.completadas}</p>
            <p className="mt-1 text-xs text-zinc-500">Sesiones finalizadas</p>
          </div>

          <div className="vicia-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Canceladas
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <XCircle className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-zinc-900">{kpis.canceladas}</p>
            <p className="mt-1 text-xs text-zinc-500">Bajas del día</p>
          </div>

          <div className="vicia-card border-vicia-accent/30 bg-gradient-to-br from-vicia-primary to-[#7B2FF7] p-5 text-white">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
                Ingresos estimados
              </p>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white">
                <Euro className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold">{formatCurrency(kpis.ingresos)}</p>
            <p className="mt-1 text-xs text-white/75">Sin contar cancelaciones</p>
          </div>
        </div>
      )}

      {/* Cuerpo: Próximas sesiones + Ocupación por sala */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Próximas sesiones */}
        <div className="vicia-card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-zinc-100 px-5 py-4">
            <div>
              <h3 className="text-base font-bold text-zinc-900">Sesiones de hoy</h3>
              <p className="text-xs text-zinc-500">Ordenadas por hora de inicio</p>
            </div>
            <Link
              to="/reservas"
              className="inline-flex items-center gap-1 text-xs font-semibold text-vicia-primary hover:underline"
            >
              Ver agenda completa
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3 p-5">
              <SkeletonCard rows={2} />
              <SkeletonCard rows={2} />
            </div>
          ) : proximasSesiones.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<CalendarClock className="h-6 w-6" />}
                title="Sin sesiones programadas para hoy"
                description="Todavía no hay reservas registradas para el día de hoy."
                action={
                  <Link to="/reservas?nueva=1" className="vicia-btn-primary text-xs">
                    Crear primera reserva
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {proximasSesiones.map((reserva) => {
                const estadoUp = reserva.estado.toUpperCase();
                const canCancel = estadoUp !== 'CANCELADA' && estadoUp !== 'COMPLETADA';
                return (
                  <div
                    key={reserva.id_reserva}
                    className="flex flex-col justify-between gap-3 px-5 py-4 transition hover:bg-zinc-50/70 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="flex w-16 shrink-0 flex-col items-center justify-center rounded-xl bg-vicia-soft px-2 py-2 text-vicia-primary">
                        <Clock className="mb-0.5 h-3.5 w-3.5" />
                        <span className="text-sm font-extrabold leading-none">
                          {formatTime(reserva.inicio)}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-vicia-primary">
                            {reserva.codigo_ref}
                          </span>
                          <span className="font-semibold text-zinc-900">
                            {reserva.cliente.nombre}
                          </span>
                          {reserva.cliente.pendiente_registro && <PendienteRegistroBadge />}
                        </div>
                        <p className="mt-0.5 text-sm text-zinc-600">
                          {getServicioNombre(reserva.servicio)} ·{' '}
                          <span className="font-medium text-zinc-800">
                            {getSalaNombre(reserva.sala)}
                          </span>
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <EstadoReservaBadge estado={reserva.estado} />
                          <OrigenBadge origen={reserva.origen} />
                          <span className="text-xs font-semibold text-zinc-600">
                            {formatCurrency(reserva.precio_aplicado)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => setDetailReserva(reserva)}
                        className="vicia-btn-secondary px-3 py-1.5 text-xs"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Detalle
                      </button>
                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => setCancelReserva(reserva)}
                          className="inline-flex items-center gap-1 rounded-control border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Cancelar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Ocupación por sala/zona */}
        <div className="vicia-card">
          <div className="border-b border-zinc-100 px-5 py-4">
            <h3 className="text-base font-bold text-zinc-900">Ocupación por sala</h3>
            <p className="text-xs text-zinc-500">Franjas activas sobre 6 horas (16:00–22:00)</p>
          </div>

          <div className="space-y-4 p-5">
            {loading ? (
              <SkeletonCard rows={4} />
            ) : ocupacionSalas.length === 0 ? (
              <div className="py-6 text-center text-sm text-zinc-500">
                <Gamepad2 className="mx-auto mb-2 h-6 w-6 text-zinc-300" />
                No hay salas configuradas todavía.
              </div>
            ) : (
              ocupacionSalas.map((sala) => {
                const pct = Math.min(100, Math.round((sala.reservasActivas / TOTAL_SLOTS_DIA) * 100));
                return (
                  <div key={sala.id_sala} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold text-zinc-900">{sala.nombre}</p>
                        <p className="text-xs text-zinc-500">{sala.zona}</p>
                      </div>
                      <span className="rounded-full bg-vicia-soft px-2.5 py-0.5 text-xs font-bold text-vicia-primary">
                        {sala.reservasActivas}/{TOTAL_SLOTS_DIA} franjas
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className="h-full rounded-full bg-vicia-primary transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Modales */}
      <ReservaDetailModal
        reserva={detailReserva}
        onClose={() => setDetailReserva(null)}
        onUpdated={handleReservaUpdated}
        onRequestCancel={(r) => setCancelReserva(r)}
      />

      <CancelarReservaModal
        reserva={cancelReserva}
        onClose={() => setCancelReserva(null)}
        onCancelled={handleReservaUpdated}
      />
    </div>
  );
}
