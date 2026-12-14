import type { Reserva, ReservaSalaInfo, ReservaServicioInfo } from '../types';

export function formatCurrency(amount: number | null | undefined): string {
  const value = Number(amount ?? 0);
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

/** Devuelve YYYY-MM-DD en hora local */
export function toDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toDateInputValue(dt);
}

export function formatTime(isoOrTime: string): string {
  if (!isoOrTime) return '--:--';
  if (/^\d{2}:\d{2}/.test(isoOrTime)) return isoOrTime.slice(0, 5);
  const dt = new Date(isoOrTime);
  if (Number.isNaN(dt.getTime())) return isoOrTime;
  return dt.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
}

export function formatDate(isoOrDate: string): string {
  if (!isoOrDate) return '—';
  const dt = isoOrDate.length === 10 ? new Date(`${isoOrDate}T00:00:00`) : new Date(isoOrDate);
  if (Number.isNaN(dt.getTime())) return isoOrDate;
  return dt.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateLong(date: Date = new Date()): string {
  const formatted = date.toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('es-ES', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function extractDatePart(iso: string): string {
  if (!iso) return '';
  if (iso.length >= 10 && /^\d{4}-\d{2}-\d{2}/.test(iso)) {
    // Parsear en local para evitar desfases UTC
    const dt = new Date(iso);
    if (!Number.isNaN(dt.getTime())) {
      return toDateInputValue(dt);
    }
    return iso.slice(0, 10);
  }
  return '';
}

export function getSalaNombre(sala: Reserva['sala']): string {
  if (!sala) return 'Sin sala';
  if (typeof sala === 'string') return sala;
  return (sala as ReservaSalaInfo).nombre;
}

export function getSalaId(sala: Reserva['sala']): number | undefined {
  if (!sala || typeof sala === 'string') return undefined;
  return sala.id_sala;
}

export function getServicioNombre(servicio: Reserva['servicio']): string {
  if (!servicio) return 'Sin servicio';
  if (typeof servicio === 'string') return servicio;
  return (servicio as ReservaServicioInfo).nombre;
}

export function getZonaNombreFromReserva(reserva: Reserva): string {
  if (typeof reserva.servicio !== 'string' && reserva.servicio?.zona) {
    return reserva.servicio.zona;
  }
  if (typeof reserva.sala !== 'string' && reserva.sala?.zona) {
    return reserva.sala.zona;
  }
  return '';
}

export function getInitials(nombre: string): string {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'V2';
}

export function formatOrigen(origen: string | null | undefined): string {
  switch ((origen || '').toUpperCase()) {
    case 'APP_MOVIL':
    case 'APP':
      return 'App móvil';
    case 'TELEFONO':
      return 'Teléfono';
    case 'RECEPCION':
    case 'PRESENCIAL':
      return 'Recepción';
    case 'WEB':
      return 'Web';
    default:
      return origen || 'Desconocido';
  }
}

/**
 * Normaliza un teléfono español/internacional a formato E.164 (^[+][1-9][0-9]{7,14}$).
 * Si el usuario escribe 9 dígitos sin prefijo (ej. 611223344), antepone +34 automáticamente.
 */
export function normalizarTelefonoE164(input: string): string {
  const clean = input.replace(/[\s\-().]/g, '');
  if (!clean) return '';
  if (clean.startsWith('+')) return clean;
  if (clean.startsWith('00')) return `+${clean.slice(2)}`;
  if (/^[6789]\d{8}$/.test(clean)) return `+34${clean}`;
  return clean;
}

export function esTelefonoE164Valido(tel: string): boolean {
  return /^[+][1-9][0-9]{7,14}$/.test(tel);
}

