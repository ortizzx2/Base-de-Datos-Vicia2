// Contrato de datos estrictamente alineado con Vicia2_API_openapi.yaml y backend FastAPI

export type RolUsuario = 'CLIENTE' | 'RECEPCION' | 'ADMIN' | string;

export interface Usuario {
  id_usuario: number;
  rol: RolUsuario;
  nombre: string;
  email: string | null;
  telefono: string;
  avatar_url: string | null;
  activo: boolean;
  fecha_alta: string;
  pendiente_registro: boolean;
}

export interface Zona {
  id_zona: number;
  nombre: string;
}

export interface ServicioSala {
  id_sala: number;
  nombre: string;
}

export type AsignacionSala = 'CLIENTE' | 'AUTOMATICA';

export interface Servicio {
  id_servicio: number;
  id_zona: number;
  zona: string;
  nombre: string;
  descripcion: string | null;
  duracion_min: number;
  precio_orientativo: number;
  activo: boolean;
  asignacion_sala?: AsignacionSala;
  salas: ServicioSala[];
}

export type OrigenReserva = 'APP_MOVIL' | 'RECEPCION' | 'TELEFONO' | string;

export interface Franja {
  inicio: string;
  fin: string;
  libre: boolean;
  ocupada_por: OrigenReserva | null;
}

export interface DisponibilidadSala {
  id_sala: number;
  sala: string;
  franjas: Franja[];
}

export type EstadoReserva = 'PENDIENTE' | 'CONFIRMADA' | 'CANCELADA' | 'COMPLETADA' | string;

export interface ReservaCliente {
  id_usuario: number;
  nombre: string;
  telefono: string;
  pendiente_registro: boolean;
}

export interface ReservaSalaInfo {
  id_sala: number;
  nombre: string;
  id_zona?: number;
  zona?: string;
}

export interface ReservaServicioInfo {
  id_servicio: number;
  nombre: string;
  id_zona?: number;
  zona?: string;
}

export interface Reserva {
  id_reserva: number;
  codigo_ref: string;
  cliente: ReservaCliente;
  sala: ReservaSalaInfo | string;
  servicio: ReservaServicioInfo | string;
  estado: EstadoReserva;
  origen: OrigenReserva;
  inicio: string;
  fin: string;
  duracion_aplicada_min: number;
  precio_aplicado: number;
  fecha_creacion: string;
  cancelada_en: string | null;
  cancelada_por: string | number | null;
  motivo_cancelacion: string | null;
}

// Payloads de autenticación y operaciones

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  token: string;
  usuario: Usuario;
}

export interface UpdatePerfilPayload {
  nombre: string;
  telefono: string;
  email: string;
  avatar_url?: string | null;
}

export interface UpdatePasswordPayload {
  password_actual: string;
  password_nueva: string;
}

export interface CreateReservaPayload {
  id_servicio: number;
  inicio: string;
  id_sala?: number;
  id_usuario?: number;
  origen?: 'RECEPCION' | 'TELEFONO';
}

export interface CancelarReservaPayload {
  motivo: string;
}

export interface CambiarEstadoReservaPayload {
  estado: 'CONFIRMADA' | 'COMPLETADA';
}

export interface CreateClienteRapidoPayload {
  nombre: string;
  telefono: string;
  email?: string;
}

export interface ServicioPayload {
  id_zona: number;
  nombre: string;
  descripcion?: string | null;
  duracion_min: number;
  precio_orientativo: number;
  asignacion_sala: AsignacionSala;
  salas: number[];
}

export interface ReservasQueryParams {
  fecha?: string;
  q?: string;
  id_sala?: number;
  estado?: EstadoReserva;
  incluir_canceladas?: boolean;
}

export interface ApiErrorResponse {
  codigo: string;
  mensaje: string;
}
