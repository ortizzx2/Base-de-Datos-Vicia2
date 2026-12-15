import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Ban,
  CalendarDays,
  Clock,
  Eye,
  Filter,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { getApiErrorMessage } from '../api/client';
import { CancelarReservaModal } from '../components/reservas/CancelarReservaModal';
import { NuevaReservaModal } from '../components/reservas/NuevaReservaModal';
import { ReservaDetailModal } from '../components/reservas/ReservaDetailModal';
import { EstadoReservaBadge, OrigenBadge, PendienteRegistroBadge } from '../components/ui/Badges';
import { EmptyState, LoadingSpinner } from '../components/ui/States';
import { useToast } from '../context/ToastContext';
import { reservasService } from '../services/reservasService';
import { serviciosService } from '../services/serviciosService';
import type { DisponibilidadSala, Reserva, Servicio, Zona } from '../types';
import {
  addDays,
  formatCurrency,
  formatDate,
  formatOrigen,
  formatTime,
  getSalaId,
  getSalaNombre,
  getServicioNombre,
  toDateInputValue,
} from '../utils/format';

type VistaMode = 'parrilla' | 'tabla';
type RangoFecha = 'hoy' | 'manana' | 'semana' | 'concreta';

export function ReservasPage() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [vista, setVista] = useState<VistaMode>('parrilla');
  const [rangoFecha, setRangoFecha] = useState<RangoFecha>('hoy');
  const [fechaConcreta, setFechaConcreta] = useState<string>(toDateInputValue());

  const [filtroEstado, setFiltroEstado] = useState<string>('');
  const [filtroZona, setFiltroZona] = useState<string>('');
  const [filtroSala, setFiltroSala] = useState<string>('');
  const [filtroOrigen, setFiltroOrigen] = useState<string>('');
  const [busqueda, setBusqueda] = useState<string>('');

  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [disponibilidadParrilla, setDisponibilidadParrilla] = useState<DisponibilidadSala[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadingParrilla, setLoadingParrilla] = useState(false);

  const [detailReserva, setDetailReserva] = useState<Reserva | null>(null);
  const [cancelReserva, setCancelReserva] = useState<Reserva | null>(null);
  const [nuevaOpen, setNuevaOpen] = useState(false);
  const [nuevaPreset, setNuevaPreset] = useState<{
    servicioId?: number;
    salaId?: number;
    fecha?: string;
    inicio?: string;
  }>({});

  const hoy = toDateInputValue();
  const manana = addDays(hoy, 1);

  const fechaActivaParrilla = useMemo(() => {
    if (rangoFecha === 'manana') return manana;
    if (rangoFecha === 'concreta') return fechaConcreta;
    return hoy;
  }, [rangoFecha, fechaConcreta, hoy, manana]);

  useEffect(() => {
    if (searchParams.get('nueva') === '1') {
      setNuevaPreset({ fecha: fechaActivaParrilla });
      setNuevaOpen(true);
      searchParams.delete('nueva');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Cargar catálogo inicial (servicios y zonas)
  useEffect(() => {
    let active = true;
    const loadCatalog = async () => {
      try {
        const servs = await serviciosService.list({ incluirInactivos: true });
        const zns = await serviciosService.listZonas(servs);
        if (active) {
          setServicios(servs);
          setZonas(zns);
        }
      } catch (err) {
        if (active) {
          toast.error(getApiErrorMessage(err, 'No se pudo cargar el catálogo de salas y zonas.'));
        }
      }
    };
    void loadCatalog();
    return () => {
      active = false;
    };
  }, [toast]);

  // Mapa id_sala -> id_zona para poder filtrar reservas por zona aunque el backend no devuelva id_zona dentro de reserva.sala
  const salaZonaMap = useMemo(() => {
    const map = new Map<number, number>();
    servicios.forEach((s) => {
      s.salas.forEach((sl) => {
        if (!map.has(sl.id_sala)) map.set(sl.id_sala, s.id_zona);
      });
    });
    return map;
  }, [servicios]);

  const salasDisponibles = useMemo(() => {
    const map = new Map<number, { id_sala: number; nombre: string; id_zona: number; zona: string }>();
    servicios.forEach((s) => {
      if (filtroZona && String(s.id_zona) !== filtroZona) return;
      s.salas.forEach((sala) => {
        if (!map.has(sala.id_sala)) {
          map.set(sala.id_sala, {
            id_sala: sala.id_sala,
            nombre: sala.nombre,
            id_zona: s.id_zona,
            zona: s.zona,
          });
        }
      });
    });
    return Array.from(map.values());
  }, [servicios, filtroZona]);

  // Cargar reservas según rango de fechas (usando listRange para 7 días)
  const loadReservas = useCallback(async () => {
    setLoading(true);
    try {
      const list =
        rangoFecha === 'semana'
          ? await reservasService.listRange(hoy, 7, { incluir_canceladas: true })
          : await reservasService.list({
              fecha: rangoFecha === 'manana' ? manana : rangoFecha === 'concreta' ? fechaConcreta : hoy,
              incluir_canceladas: true,
            });

      setReservas(list);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudieron cargar las reservas.'));
    } finally {
      setLoading(false);
    }
  }, [rangoFecha, hoy, manana, fechaConcreta, toast]);

  useEffect(() => {
    void loadReservas();
  }, [loadReservas]);

  // Cargar disponibilidad para la parrilla horaria (deduplicando servicios que cubren las mismas salas)
  const loadDisponibilidadParrilla = useCallback(async () => {
    if (vista !== 'parrilla' || servicios.length === 0) return;

    setLoadingParrilla(true);
    try {
      const coveredSalas = new Set<number>();
      const serviciosMinimos: Servicio[] = [];
      for (const s of servicios) {
        if (!s.activo) continue;
        const aportaNuevaSala = s.salas.some((sl) => !coveredSalas.has(sl.id_sala));
        if (aportaNuevaSala) {
          serviciosMinimos.push(s);
          s.salas.forEach((sl) => coveredSalas.add(sl.id_sala));
        }
      }

      const resultados = await Promise.all(
        serviciosMinimos.map((s) =>
          serviciosService
            .getDisponibilidad(s.id_servicio, fechaActivaParrilla)
            .catch(() => [] as DisponibilidadSala[]),
        ),
      );

      const porSala = new Map<number, DisponibilidadSala>();
      resultados.flat().forEach((disp) => {
        const existing = porSala.get(disp.id_sala);
        if (!existing) {
          porSala.set(disp.id_sala, {
            id_sala: disp.id_sala,
            sala: disp.sala,
            franjas: [...disp.franjas],
          });
        } else {
          disp.franjas.forEach((f) => {
            const match = existing.franjas.find((ef) => ef.inicio === f.inicio);
            if (!match) {
              existing.franjas.push(f);
            } else if (!f.libre) {
              match.libre = false;
              match.ocupada_por = f.ocupada_por || match.ocupada_por;
            }
          });
        }
      });

      setDisponibilidadParrilla(Array.from(porSala.values()));
    } finally {
      setLoadingParrilla(false);
    }
  }, [vista, servicios, fechaActivaParrilla]);

  useEffect(() => {
    void loadDisponibilidadParrilla();
  }, [loadDisponibilidadParrilla]);

  // Filtrado en memoria de la parrilla por zona/sala (sin volver a consultar la API)
  const disponibilidadFiltrada = useMemo(() => {
    return disponibilidadParrilla.filter((disp) => {
      if (filtroSala && String(disp.id_sala) !== filtroSala) return false;
      if (filtroZona && String(salaZonaMap.get(disp.id_sala) ?? '') !== filtroZona) return false;
      return true;
    });
  }, [disponibilidadParrilla, filtroSala, filtroZona, salaZonaMap]);

  // Columnas dinámicas de hora derivadas de las franjas reales del backend (soporta tramos de 30m y cierre de madrugada)
  const columnasInicio = useMemo(() => {
    const map = new Map<string, string>(); // inicioIso -> HH:mm
    disponibilidadFiltrada.forEach((disp) => {
      disp.franjas.forEach((f) => {
        if (!map.has(f.inicio)) {
          map.set(f.inicio, formatTime(f.inicio));
        }
      });
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => new Date(a).getTime() - new Date(b).getTime())
      .map(([iso, label]) => ({ iso, label }));
  }, [disponibilidadFiltrada]);

  const reservasFiltradas = useMemo(() => {
    return reservas.filter((r) => {
      if (filtroEstado && r.estado.toUpperCase() !== filtroEstado.toUpperCase()) return false;
      if (filtroOrigen && r.origen.toUpperCase() !== filtroOrigen.toUpperCase()) return false;
      const salaId = getSalaId(r.sala);
      if (filtroSala && String(salaId ?? '') !== filtroSala) return false;
      if (filtroZona) {
        const zId =
          (typeof r.servicio !== 'string' ? r.servicio.id_zona : undefined) ??
          (typeof r.sala !== 'string' ? r.sala.id_zona : undefined) ??
          (salaId ? salaZonaMap.get(salaId) : undefined);
        if (String(zId ?? '') !== filtroZona) return false;
      }
      if (busqueda.trim()) {
        const q = busqueda.trim().toLowerCase();
        const matchRef = r.codigo_ref.toLowerCase().includes(q);
        const matchNombre = r.cliente.nombre.toLowerCase().includes(q);
        const matchTel = (r.cliente.telefono ?? '').toLowerCase().includes(q);
        if (!matchRef && !matchNombre && !matchTel) return false;
      }
      return true;
    });
  }, [reservas, filtroEstado, filtroOrigen, filtroSala, filtroZona, busqueda, salaZonaMap]);

  const handleReservaUpdated = (updated: Reserva) => {
    setReservas((prev) => prev.map((r) => (r.id_reserva === updated.id_reserva ? updated : r)));
    setDetailReserva((curr) => (curr?.id_reserva === updated.id_reserva ? updated : curr));
    setCancelReserva(null);
    void loadDisponibilidadParrilla();
  };

  const handleReservaCreated = () => {
    void loadReservas();
    void loadDisponibilidadParrilla();
  };

  const findReservaInSlot = (idSala: number, slotInicioIso: string): Reserva | undefined => {
    const slotMs = new Date(slotInicioIso).getTime();
    return reservas.find((r) => {
      if (r.estado.toUpperCase() === 'CANCELADA') return false;
      if (getSalaId(r.sala) !== idSala) return false;
      const startMs = new Date(r.inicio).getTime();
      const endMs = new Date(r.fin).getTime();
      return slotMs >= startMs && slotMs < endMs;
    });
  };

  const handleSlotFreeClick = (idSala: number, inicioIso: string) => {
    const servMatch = servicios.find(
      (s) => s.activo && s.salas.some((sl) => sl.id_sala === idSala),
    );
    setNuevaPreset({
      servicioId: servMatch?.id_servicio,
      salaId: idSala,
      fecha: fechaActivaParrilla,
      inicio: inicioIso,
    });
    setNuevaOpen(true);
  };

  const clearFilters = () => {
    setFiltroEstado('');
    setFiltroZona('');
    setFiltroSala('');
    setFiltroOrigen('');
    setBusqueda('');
  };

  const hasActiveFilters = Boolean(
    filtroEstado || filtroZona || filtroSala || filtroOrigen || busqueda.trim(),
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="inline-flex rounded-control border border-zinc-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setVista('parrilla')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              vista === 'parrilla'
                ? 'bg-vicia-primary text-white shadow-sm'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
            Parrilla horaria
          </button>
          <button
            type="button"
            onClick={() => setVista('tabla')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              vista === 'tabla'
                ? 'bg-vicia-primary text-white shadow-sm'
                : 'text-zinc-600 hover:text-zinc-900'
            }`}
          >
            <List className="h-4 w-4" />
            Listado ({reservasFiltradas.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              void loadReservas();
              void loadDisponibilidadParrilla();
            }}
            className="vicia-btn-secondary py-2 text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading || loadingParrilla ? 'animate-spin' : ''}`} />
            Refrescar
          </button>
          <button
            type="button"
            onClick={() => {
              setNuevaPreset({ fecha: fechaActivaParrilla });
              setNuevaOpen(true);
            }}
            className="vicia-btn-primary py-2 text-xs"
          >
            <Plus className="h-4 w-4" />
            Nueva reserva
          </button>
        </div>
      </div>

      {/* Filtros combinables */}
      <div className="vicia-card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'hoy', label: 'Hoy' },
                { key: 'manana', label: 'Mañana' },
                { key: 'semana', label: 'Próximos 7 días' },
                { key: 'concreta', label: 'Fecha concreta' },
              ] as { key: RangoFecha; label: string }[]
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => {
                  setRangoFecha(opt.key);
                  if (opt.key === 'semana' && vista === 'parrilla') {
                    setVista('tabla');
                  }
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  rangoFecha === opt.key
                    ? 'bg-vicia-soft text-vicia-primary ring-1 ring-vicia-accent/40'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
                }`}
              >
                {opt.label}
              </button>
            ))}

            {rangoFecha === 'concreta' && (
              <input
                type="date"
                value={fechaConcreta}
                onChange={(e) => setFechaConcreta(e.target.value)}
                className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-800 focus:border-vicia-primary focus:outline-none"
              />
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-vicia-primary hover:underline"
            >
              Limpiar filtros
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por código (VC2A...), nombre o teléfono..."
              className="vicia-input py-2 pl-9 text-xs"
            />
          </div>

          <select
            value={filtroZona}
            onChange={(e) => {
              setFiltroZona(e.target.value);
              setFiltroSala('');
            }}
            className="vicia-input py-2 text-xs"
            aria-label="Filtrar por zona"
          >
            <option value="">Todas las zonas</option>
            {zonas.map((z) => (
              <option key={z.id_zona} value={z.id_zona}>
                {z.nombre}
              </option>
            ))}
          </select>

          <select
            value={filtroSala}
            onChange={(e) => setFiltroSala(e.target.value)}
            className="vicia-input py-2 text-xs"
            aria-label="Filtrar por sala"
          >
            <option value="">Todas las salas</option>
            {salasDisponibles.map((s) => (
              <option key={s.id_sala} value={s.id_sala}>
                {s.nombre}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value)}
              className="vicia-input py-2 text-xs"
              aria-label="Filtrar por estado"
            >
              <option value="">Estado</option>
              <option value="PENDIENTE">Pendiente</option>
              <option value="CONFIRMADA">Confirmada</option>
              <option value="COMPLETADA">Completada</option>
              <option value="CANCELADA">Cancelada</option>
            </select>

            <select
              value={filtroOrigen}
              onChange={(e) => setFiltroOrigen(e.target.value)}
              className="vicia-input py-2 text-xs"
              aria-label="Filtrar por origen"
            >
              <option value="">Origen</option>
              <option value="APP_MOVIL">App móvil</option>
              <option value="RECEPCION">Recepción</option>
              <option value="TELEFONO">Teléfono</option>
            </select>
          </div>
        </div>
      </div>

      {/* PARRILLA HORARIA DINÁMICA */}
      {vista === 'parrilla' ? (
        <div className="vicia-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-vicia-primary" />
              <span className="text-sm font-bold text-zinc-900">
                Parrilla del {formatDate(fechaActivaParrilla)}
              </span>
            </div>
            <div className="flex items-center gap-4 text-xs text-zinc-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                Libre (clic para reservar)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-vicia-primary" />
                Ocupada (clic para detalle)
              </span>
            </div>
          </div>

          {loadingParrilla ? (
            <LoadingSpinner label="Cargando disponibilidad de salas..." />
          ) : disponibilidadFiltrada.length === 0 || columnasInicio.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Filter className="h-6 w-6" />}
                title="No hay franjas disponibles para mostrar"
                description="Ajusta el filtro de zona o sala, o comprueba que existan servicios activos."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50/80 text-xs font-bold uppercase tracking-wider text-zinc-500">
                    <th className="sticky left-0 z-10 w-44 bg-zinc-50 px-5 py-3 shadow-[1px_0_0_#e4e4e7]">
                      Sala
                    </th>
                    {columnasInicio.map((col) => (
                      <th key={col.iso} className="min-w-[104px] px-2 py-3 text-center">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-zinc-400" />
                          {col.label}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {disponibilidadFiltrada.map((disp) => (
                    <tr key={disp.id_sala} className="hover:bg-zinc-50/40">
                      <td className="sticky left-0 z-10 bg-white px-5 py-3.5 shadow-[1px_0_0_#f4f4f5]">
                        <p className="font-bold text-zinc-900">{disp.sala}</p>
                        <p className="text-[11px] text-zinc-400">Sala #{disp.id_sala}</p>
                      </td>
                      {columnasInicio.map((col) => {
                        const franja = disp.franjas.find((f) => f.inicio === col.iso);
                        const reservaMatch = findReservaInSlot(disp.id_sala, col.iso);

                        if (!franja) {
                          return (
                            <td key={col.iso} className="px-1.5 py-2.5 text-center">
                              <div className="rounded-xl bg-zinc-50 px-2 py-3 text-[11px] text-zinc-300">
                                —
                              </div>
                            </td>
                          );
                        }

                        if (!franja.libre || reservaMatch) {
                          const estadoUp = reservaMatch?.estado.toUpperCase();
                          const slotStyle =
                            estadoUp === 'COMPLETADA'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-900 hover:bg-emerald-100/80'
                              : estadoUp === 'PENDIENTE'
                                ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100/80'
                                : 'border-vicia-accent/40 bg-vicia-soft text-vicia-primary hover:bg-[#e5d4ff]';

                          return (
                            <td key={col.iso} className="px-1.5 py-2.5">
                              <button
                                type="button"
                                onClick={() => {
                                  if (reservaMatch) {
                                    setDetailReserva(reservaMatch);
                                  } else {
                                    toast.info(
                                      `Franja ocupada (${formatOrigen(franja.ocupada_por)}).`,
                                    );
                                  }
                                }}
                                className={`flex w-full flex-col items-start rounded-xl border p-2 text-left transition ${slotStyle}`}
                              >
                                <span className="w-full truncate text-xs font-bold">
                                  {reservaMatch?.cliente.nombre || formatOrigen(franja.ocupada_por)}
                                </span>
                                <span className="mt-0.5 text-[10px] font-medium opacity-80">
                                  {reservaMatch ? reservaMatch.codigo_ref : 'Ocupada'}
                                </span>
                              </button>
                            </td>
                          );
                        }

                        return (
                          <td key={col.iso} className="px-1.5 py-2.5">
                            <button
                              type="button"
                              onClick={() => handleSlotFreeClick(disp.id_sala, franja.inicio)}
                              className="group flex w-full flex-col items-center justify-center rounded-xl border border-dashed border-zinc-200 bg-white px-2 py-2.5 text-xs font-semibold text-emerald-700 transition hover:border-vicia-primary hover:bg-vicia-soft/40 hover:text-vicia-primary"
                            >
                              <span className="group-hover:hidden">Libre</span>
                              <span className="hidden items-center gap-1 group-hover:inline-flex">
                                <Plus className="h-3.5 w-3.5" />
                                Reservar
                              </span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* VISTA LISTADO / TABLA */
        <div className="vicia-card overflow-hidden">
          {loading ? (
            <LoadingSpinner label="Cargando reservas..." />
          ) : reservasFiltradas.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<CalendarDays className="h-6 w-6" />}
                title="No hay reservas con estos filtros"
                description="Prueba a ampliar el rango de fechas o limpiar los filtros aplicados."
                action={
                  hasActiveFilters ? (
                    <button type="button" onClick={clearFilters} className="vicia-btn-soft text-xs">
                      Limpiar filtros
                    </button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-100 bg-zinc-50/80 text-xs font-bold uppercase tracking-wider text-zinc-500">
                    <th className="px-5 py-3">Ref. / Fecha</th>
                    <th className="px-4 py-3">Cliente</th>
                    <th className="px-4 py-3">Servicio y Sala</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Origen</th>
                    <th className="px-4 py-3 text-right">Importe</th>
                    <th className="px-5 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {reservasFiltradas.map((r) => {
                    const estadoUp = r.estado.toUpperCase();
                    const canCancel = estadoUp !== 'CANCELADA' && estadoUp !== 'COMPLETADA';
                    return (
                      <tr key={r.id_reserva} className="transition hover:bg-zinc-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-vicia-primary">{r.codigo_ref}</p>
                          <p className="text-xs text-zinc-500">
                            {formatDate(r.inicio)} · {formatTime(r.inicio)}–{formatTime(r.fin)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-zinc-900">{r.cliente.nombre}</span>
                            {r.cliente.pendiente_registro && <PendienteRegistroBadge />}
                          </div>
                          <p className="text-xs text-zinc-500">
                            {r.cliente.telefono || 'Sin teléfono'}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-zinc-900">{getServicioNombre(r.servicio)}</p>
                          <p className="text-xs text-zinc-500">{getSalaNombre(r.sala)}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <EstadoReservaBadge estado={r.estado} />
                        </td>
                        <td className="px-4 py-3.5">
                          <OrigenBadge origen={r.origen} />
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold text-zinc-900">
                          {formatCurrency(r.precio_aplicado)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDetailReserva(r)}
                              className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 transition hover:border-vicia-accent hover:bg-vicia-soft hover:text-vicia-primary"
                              title="Ver detalle"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            {canCancel && (
                              <button
                                type="button"
                                onClick={() => setCancelReserva(r)}
                                className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-600 transition hover:bg-rose-100"
                                title="Cancelar reserva"
                              >
                                <Ban className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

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

      <NuevaReservaModal
        open={nuevaOpen}
        onClose={() => setNuevaOpen(false)}
        onCreated={handleReservaCreated}
        initialServicioId={nuevaPreset.servicioId}
        initialSalaId={nuevaPreset.salaId}
        initialFecha={nuevaPreset.fecha}
        initialInicio={nuevaPreset.inicio}
      />
    </div>
  );
}
