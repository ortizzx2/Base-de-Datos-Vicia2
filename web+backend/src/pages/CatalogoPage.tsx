import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Edit3,
  Gamepad2,
  MapPin,
  Plus,
  Power,
  RefreshCw,
} from 'lucide-react';
import { getApiErrorMessage } from '../api/client';
import { ActivoBadge } from '../components/ui/Badges';
import { Modal } from '../components/ui/Modal';
import { EmptyState, LoadingSpinner } from '../components/ui/States';
import { useToast } from '../context/ToastContext';
import { serviciosService } from '../services/serviciosService';
import type { AsignacionSala, DisponibilidadSala, Servicio, ServicioSala, Zona } from '../types';
import { formatCurrency, formatOrigen, formatTime, toDateInputValue } from '../utils/format';

export function CatalogoPage() {
  const toast = useToast();

  const [servicios, setServicios] = useState<Servicio[]>([]);
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [loading, setLoading] = useState(true);
  const [zonaFiltro, setZonaFiltro] = useState<string>('');

  // Modal de disponibilidad por fecha y sala
  const [dispServicio, setDispServicio] = useState<Servicio | null>(null);
  const [dispFecha, setDispFecha] = useState<string>(toDateInputValue());
  const [dispSalaId, setDispSalaId] = useState<string>('');
  const [dispData, setDispData] = useState<DisponibilidadSala[]>([]);
  const [loadingDisp, setLoadingDisp] = useState(false);

  // Modal crear / editar servicio (habilitado para RECEPCION y ADMIN según OpenAPI)
  const [formOpen, setFormOpen] = useState(false);
  const [editingServicio, setEditingServicio] = useState<Servicio | null>(null);
  const [formZonaId, setFormZonaId] = useState<number | ''>('');
  const [formNombre, setFormNombre] = useState('');
  const [formDescripcion, setFormDescripcion] = useState('');
  const [formDuracion, setFormDuracion] = useState(60);
  const [formPrecio, setFormPrecio] = useState(15);
  const [formAsignacion, setFormAsignacion] = useState<AsignacionSala>('CLIENTE');
  const [formSalasIds, setFormSalasIds] = useState<number[]>([]);
  const [savingForm, setSavingForm] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const servList = await serviciosService.list({ incluirInactivos: true });
      const zonaList = await serviciosService.listZonas(servList);
      setServicios(servList);
      setZonas(zonaList);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo cargar el catálogo de servicios.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  // Todas las salas conocidas en el sistema (derivadas de los servicios)
  const todasLasSalas = useMemo<ServicioSala[]>(() => {
    const map = new Map<number, ServicioSala>();
    servicios.forEach((s) => {
      s.salas.forEach((sl) => {
        if (!map.has(sl.id_sala)) map.set(sl.id_sala, sl);
      });
    });
    return Array.from(map.values()).sort((a, b) => a.id_sala - b.id_sala);
  }, [servicios]);

  const serviciosPorZona = useMemo(() => {
    const filtered = zonaFiltro
      ? servicios.filter((s) => String(s.id_zona) === zonaFiltro)
      : servicios;

    const groups = new Map<string, Servicio[]>();
    filtered.forEach((s) => {
      const key = s.zona || `Zona #${s.id_zona}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(s);
    });
    return Array.from(groups.entries());
  }, [servicios, zonaFiltro]);

  const loadDisponibilidad = useCallback(async () => {
    if (!dispServicio || !dispFecha) return;
    setLoadingDisp(true);
    try {
      const data = await serviciosService.getDisponibilidad(
        dispServicio.id_servicio,
        dispFecha,
        dispSalaId ? Number(dispSalaId) : undefined,
      );
      setDispData(data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo consultar la disponibilidad.'));
      setDispData([]);
    } finally {
      setLoadingDisp(false);
    }
  }, [dispServicio, dispFecha, dispSalaId, toast]);

  useEffect(() => {
    if (dispServicio) {
      void loadDisponibilidad();
    }
  }, [dispServicio, loadDisponibilidad]);

  const openCreateModal = () => {
    setEditingServicio(null);
    setFormZonaId(zonas[0]?.id_zona ?? '');
    setFormNombre('');
    setFormDescripcion('');
    setFormDuracion(60);
    setFormPrecio(15);
    setFormAsignacion('CLIENTE');
    setFormSalasIds(todasLasSalas.length > 0 ? [todasLasSalas[0].id_sala] : []);
    setFormOpen(true);
  };

  const openEditModal = (servicio: Servicio) => {
    setEditingServicio(servicio);
    setFormZonaId(servicio.id_zona);
    setFormNombre(servicio.nombre);
    setFormDescripcion(servicio.descripcion ?? '');
    setFormDuracion(servicio.duracion_min);
    setFormPrecio(servicio.precio_orientativo);
    setFormAsignacion(servicio.asignacion_sala ?? 'CLIENTE');
    setFormSalasIds(servicio.salas.map((sl) => sl.id_sala));
    setFormOpen(true);
  };

  const toggleSalaInForm = (idSala: number) => {
    setFormSalasIds((prev) =>
      prev.includes(idSala) ? prev.filter((id) => id !== idSala) : [...prev, idSala],
    );
  };

  const handleSaveServicio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formZonaId || !formNombre.trim()) {
      toast.warning('Completa la zona y el nombre del servicio.');
      return;
    }
    if (formSalasIds.length === 0) {
      toast.warning('Debes asignar al menos una sala al servicio.');
      return;
    }

    setSavingForm(true);
    try {
      const payload = {
        id_zona: Number(formZonaId),
        nombre: formNombre.trim(),
        descripcion: formDescripcion.trim() || null,
        duracion_min: Number(formDuracion),
        precio_orientativo: Number(formPrecio),
        asignacion_sala: formAsignacion,
        salas: formSalasIds,
      };

      if (editingServicio) {
        const updated = await serviciosService.update(editingServicio.id_servicio, payload);
        setServicios((prev) =>
          prev.map((s) => (s.id_servicio === updated.id_servicio ? updated : s)),
        );
        toast.success(`Servicio "${updated.nombre}" actualizado.`);
      } else {
        const created = await serviciosService.create(payload);
        setServicios((prev) => [...prev, created]);
        toast.success(`Servicio "${created.nombre}" creado.`);
      }
      setFormOpen(false);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo guardar el servicio.'));
    } finally {
      setSavingForm(false);
    }
  };

  const handleToggleActivo = async (servicio: Servicio) => {
    try {
      const updated = await serviciosService.toggleActivo(servicio.id_servicio, !servicio.activo);
      setServicios((prev) =>
        prev.map((s) => (s.id_servicio === updated.id_servicio ? updated : s)),
      );
      toast.success(
        `Servicio "${servicio.nombre}" ${updated.activo ? 'activado' : 'desactivado'}.`,
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo cambiar el estado del servicio.'));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-zinc-900">Servicios, Zonas y Salas</h2>
          <p className="text-sm text-zinc-500">
            Catálogo de experiencias gaming con gestión de salas y consulta de disponibilidad
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadCatalog()}
            className="vicia-btn-secondary py-2 text-xs"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <button type="button" onClick={openCreateModal} className="vicia-btn-primary py-2 text-xs">
            <Plus className="h-4 w-4" />
            Nuevo servicio
          </button>
        </div>
      </div>

      {/* Filtro por zona */}
      <div className="vicia-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZonaFiltro('')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              zonaFiltro === ''
                ? 'bg-vicia-soft text-vicia-primary ring-1 ring-vicia-accent/40'
                : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
            }`}
          >
            Todas las zonas ({servicios.length})
          </button>
          {zonas.map((z) => (
            <button
              key={z.id_zona}
              type="button"
              onClick={() => setZonaFiltro(String(z.id_zona))}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                zonaFiltro === String(z.id_zona)
                  ? 'bg-vicia-soft text-vicia-primary ring-1 ring-vicia-accent/40'
                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
              }`}
            >
              {z.nombre}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Cargando catálogo de servicios..." />
      ) : serviciosPorZona.length === 0 ? (
        <EmptyState
          icon={<Gamepad2 className="h-6 w-6" />}
          title="No hay servicios en esta zona"
          description="Selecciona otra zona o crea un nuevo servicio."
        />
      ) : (
        <div className="space-y-6">
          {serviciosPorZona.map(([zonaNombre, items]) => (
            <section key={zonaNombre} className="space-y-3">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-extrabold text-zinc-900">{zonaNombre}</h3>
                <span className="rounded-full bg-zinc-200/80 px-2.5 py-0.5 text-xs font-semibold text-zinc-600">
                  {items.length}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((servicio) => (
                  <div
                    key={servicio.id_servicio}
                    className={`vicia-card flex flex-col justify-between p-5 transition hover:shadow-card-hover ${
                      !servicio.activo ? 'opacity-70' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-base font-bold text-zinc-900">{servicio.nombre}</h4>
                        <ActivoBadge activo={servicio.activo} />
                      </div>

                      {servicio.descripcion && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                          {servicio.descripcion}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold text-zinc-700">
                        <span className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 px-2.5 py-1">
                          <Clock className="h-3.5 w-3.5 text-vicia-primary" />
                          {servicio.duracion_min} min
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-vicia-soft px-2.5 py-1 text-vicia-primary">
                          {formatCurrency(servicio.precio_orientativo)}
                        </span>
                        {servicio.asignacion_sala && (
                          <span className="rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-medium text-zinc-600">
                            Sala: {servicio.asignacion_sala === 'AUTOMATICA' ? 'Automática' : 'A elegir'}
                          </span>
                        )}
                      </div>

                      <div className="mt-4 border-t border-zinc-100 pt-3">
                        <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                          Salas asignadas
                        </p>
                        {servicio.salas.length === 0 ? (
                          <p className="text-xs text-zinc-400">Sin salas asignadas</p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {servicio.salas.map((sala) => (
                              <span
                                key={sala.id_sala}
                                className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs font-medium text-zinc-700"
                              >
                                <MapPin className="h-3 w-3 text-zinc-400" />
                                {sala.nombre}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3.5">
                      <button
                        type="button"
                        disabled={!servicio.activo}
                        onClick={() => {
                          setDispServicio(servicio);
                          setDispFecha(toDateInputValue());
                          setDispSalaId('');
                        }}
                        className="vicia-btn-soft px-3 py-1.5 text-xs"
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        Ver disponibilidad
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(servicio)}
                          title="Editar servicio"
                          className="rounded-lg border border-zinc-200 bg-white p-1.5 text-zinc-600 transition hover:border-vicia-accent hover:text-vicia-primary"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleActivo(servicio)}
                          title={servicio.activo ? 'Desactivar servicio' : 'Activar servicio'}
                          className={`rounded-lg border p-1.5 transition ${
                            servicio.activo
                              ? 'border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          }`}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Modal de disponibilidad */}
      <Modal
        open={Boolean(dispServicio)}
        onClose={() => setDispServicio(null)}
        title={dispServicio ? `Disponibilidad · ${dispServicio.nombre}` : 'Disponibilidad'}
        subtitle="Franjas libres y ocupadas por fecha y sala (Europe/Madrid)"
        size="lg"
      >
        {dispServicio && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-600">Fecha</label>
                <input
                  type="date"
                  value={dispFecha}
                  onChange={(e) => setDispFecha(e.target.value)}
                  className="vicia-input py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-zinc-600">
                  Filtrar por sala
                </label>
                <select
                  value={dispSalaId}
                  onChange={(e) => setDispSalaId(e.target.value)}
                  className="vicia-input py-2 text-sm"
                >
                  <option value="">Todas las salas del servicio</option>
                  {dispServicio.salas.map((s) => (
                    <option key={s.id_sala} value={s.id_sala}>
                      {s.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingDisp ? (
              <LoadingSpinner label="Consultando disponibilidad..." />
            ) : dispData.length === 0 ? (
              <div className="rounded-control border border-dashed border-zinc-200 p-6 text-center text-sm text-zinc-500">
                No hay franjas disponibles para la fecha seleccionada.
              </div>
            ) : (
              <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
                {dispData.map((sala) => (
                  <div
                    key={sala.id_sala}
                    className="rounded-control border border-zinc-200/80 bg-zinc-50/50 p-4"
                  >
                    <p className="mb-2.5 text-sm font-bold text-zinc-900">{sala.sala}</p>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
                      {sala.franjas.map((f) => (
                        <div
                          key={`${sala.id_sala}-${f.inicio}`}
                          className={`rounded-xl border px-2 py-2 text-center text-xs ${
                            f.libre
                              ? 'border-emerald-200 bg-emerald-50/70 text-emerald-800'
                              : 'border-rose-200 bg-rose-50/70 text-rose-800'
                          }`}
                        >
                          <p className="font-bold">{formatTime(f.inicio)}</p>
                          <p className="mt-0.5 truncate text-[10px]">
                            {f.libre ? 'Libre' : formatOrigen(f.ocupada_por)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Modal Crear / Editar Servicio */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingServicio ? 'Editar servicio' : 'Nuevo servicio'}
        subtitle="Configura zona, duración, precio, modo de asignación y salas"
        size="md"
      >
        <form onSubmit={handleSaveServicio} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-zinc-700">Zona</label>
            <select
              value={formZonaId}
              onChange={(e) => setFormZonaId(e.target.value ? Number(e.target.value) : '')}
              className="vicia-input"
              required
            >
              <option value="">Selecciona una zona...</option>
              {zonas.map((z) => (
                <option key={z.id_zona} value={z.id_zona}>
                  {z.nombre}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-zinc-700">
              Nombre del servicio
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={formNombre}
              onChange={(e) => setFormNombre(e.target.value)}
              placeholder="Ej: Bootcamp LAN 5v5"
              className="vicia-input"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-zinc-700">Descripción</label>
            <textarea
              rows={2}
              maxLength={255}
              value={formDescripcion}
              onChange={(e) => setFormDescripcion(e.target.value)}
              placeholder="Detalles de la experiencia, equipamiento incluido..."
              className="vicia-input resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-zinc-700">
                Duración (min)
              </label>
              <input
                type="number"
                min={15}
                step={15}
                required
                value={formDuracion}
                onChange={(e) => setFormDuracion(Number(e.target.value))}
                className="vicia-input"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-semibold text-zinc-700">
                Precio orientativo (€)
              </label>
              <input
                type="number"
                min={0}
                step={0.5}
                required
                value={formPrecio}
                onChange={(e) => setFormPrecio(Number(e.target.value))}
                className="vicia-input"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-zinc-700">
              Asignación de sala
            </label>
            <select
              value={formAsignacion}
              onChange={(e) => setFormAsignacion(e.target.value as AsignacionSala)}
              className="vicia-input"
            >
              <option value="CLIENTE">CLIENTE (el jugador elige sala concreta)</option>
              <option value="AUTOMATICA">AUTOMATICA (asigna un puesto libre automáticamente)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-sm font-semibold text-zinc-700">
              Salas donde se ofrece <span className="text-rose-600">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2 rounded-control border border-zinc-200 bg-zinc-50/60 p-3">
              {todasLasSalas.map((sl) => {
                const checked = formSalasIds.includes(sl.id_sala);
                return (
                  <label
                    key={sl.id_sala}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                      checked
                        ? 'border-vicia-primary bg-vicia-soft text-vicia-primary'
                        : 'border-zinc-200 bg-white text-zinc-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSalaInForm(sl.id_sala)}
                      className="h-3.5 w-3.5 rounded border-zinc-300 text-vicia-primary focus:ring-vicia-primary"
                    />
                    <span className="truncate">{sl.nombre}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="vicia-btn-secondary"
              disabled={savingForm}
            >
              Cancelar
            </button>
            <button type="submit" className="vicia-btn-primary" disabled={savingForm}>
              {savingForm ? 'Guardando...' : editingServicio ? 'Guardar cambios' : 'Crear servicio'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
