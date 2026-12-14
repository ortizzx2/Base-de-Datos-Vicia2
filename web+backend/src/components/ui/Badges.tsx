import type { EstadoReserva, OrigenReserva } from '../../types';
import { formatOrigen } from '../../utils/format';

export function EstadoReservaBadge({ estado }: { estado: EstadoReserva }) {
  const norm = (estado || '').toUpperCase();

  if (norm === 'PENDIENTE') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
        Pendiente
      </span>
    );
  }
  if (norm === 'CONFIRMADA') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-vicia-soft px-2.5 py-1 text-xs font-semibold text-vicia-primary">
        <span className="h-1.5 w-1.5 rounded-full bg-vicia-primary" />
        Confirmada
      </span>
    );
  }
  if (norm === 'COMPLETADA') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Completada
      </span>
    );
  }
  if (norm === 'CANCELADA') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
        Cancelada
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-700">
      <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
      {estado || 'Sin estado'}
    </span>
  );
}

export function OrigenBadge({ origen }: { origen: OrigenReserva }) {
  const norm = (origen || '').toUpperCase();
  const colors: Record<string, string> = {
    APP_MOVIL: 'bg-indigo-50 text-indigo-700 border-indigo-200/70',
    TELEFONO: 'bg-sky-50 text-sky-700 border-sky-200/70',
    RECEPCION: 'bg-purple-50 text-purple-700 border-purple-200/70',
  };
  const cls = colors[norm] ?? 'bg-zinc-100 text-zinc-700 border-zinc-200';
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${cls}`}>
      {formatOrigen(origen)}
    </span>
  );
}

export function PendienteRegistroBadge() {
  return (
    <span
      title="Cliente dado de alta en recepción sin contraseña todavía (pendiente_registro: true)"
      className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
    >
      Pendiente registro
    </span>
  );
}

export function ActivoBadge({ activo }: { activo: boolean }) {
  return activo ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      Activo
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-500">
      <span className="h-1.5 w-1.5 rounded-full bg-zinc-400" />
      Inactivo
    </span>
  );
}
