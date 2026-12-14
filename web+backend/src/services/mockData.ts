import type { DisponibilidadSala, Reserva, Servicio, Usuario, Zona } from '../types';
import { addDays, toDateInputValue } from '../utils/format';

export const MOCK_ZONAS: Zona[] = [
  { id_zona: 1, nombre: 'Zona PC' },
  { id_zona: 2, nombre: 'Zona Consolas' },
  { id_zona: 3, nombre: 'Zona VIP' },
];

export const MOCK_SERVICIOS: Servicio[] = [
  {
    id_servicio: 1,
    id_zona: 1,
    zona: 'Zona PC',
    nombre: 'PC Gaming 60 min',
    descripcion: 'Sesión individual en puesto gaming RTX 240Hz.',
    duracion_min: 60,
    precio_orientativo: 8.5,
    activo: true,
    asignacion_sala: 'AUTOMATICA',
    salas: [
      { id_sala: 1, nombre: 'Sala PC 1' },
      { id_sala: 2, nombre: 'Sala PC 2' },
      { id_sala: 3, nombre: 'Sala PC 3' },
    ],
  },
  {
    id_servicio: 2,
    id_zona: 2,
    zona: 'Zona Consolas',
    nombre: 'Consola 60 min',
    descripcion: 'Sesión de consola para hasta cuatro personas.',
    duracion_min: 60,
    precio_orientativo: 12,
    activo: true,
    asignacion_sala: 'CLIENTE',
    salas: [{ id_sala: 4, nombre: 'Sala Consolas 1' }],
  },
  {
    id_servicio: 3,
    id_zona: 3,
    zona: 'Zona VIP',
    nombre: 'Simulador Racing 60 min',
    descripcion: 'Sesión en simulador de conducción con volante Direct Drive.',
    duracion_min: 60,
    precio_orientativo: 15,
    activo: true,
    asignacion_sala: 'CLIENTE',
    salas: [{ id_sala: 5, nombre: 'Sala VIP' }],
  },
  {
    id_servicio: 4,
    id_zona: 1,
    zona: 'Zona PC',
    nombre: 'PC Gaming 30 min',
    descripcion: 'Sesión corta en puesto gaming.',
    duracion_min: 30,
    precio_orientativo: 5,
    activo: false,
    asignacion_sala: 'AUTOMATICA',
    salas: [
      { id_sala: 1, nombre: 'Sala PC 1' },
      { id_sala: 2, nombre: 'Sala PC 2' },
      { id_sala: 3, nombre: 'Sala PC 3' },
    ],
  },
];

export const MOCK_STAFF_USERS: Usuario[] = [
  {
    id_usuario: 4,
    rol: 'ADMIN',
    nombre: 'Admin Demo',
    email: 'admin@vicia2.es',
    telefono: '+34600112233',
    avatar_url: null,
    activo: true,
    fecha_alta: '2026-10-01T09:00:00+02:00',
    pendiente_registro: false,
  },
  {
    id_usuario: 3,
    rol: 'RECEPCION',
    nombre: 'Recepción Demo',
    email: 'recepcion@vicia2.es',
    telefono: '+34611223344',
    avatar_url: null,
    activo: true,
    fecha_alta: '2026-10-01T09:00:00+02:00',
    pendiente_registro: false,
  },
  {
    id_usuario: 99,
    rol: 'CLIENTE',
    nombre: 'Cliente Demo',
    email: 'cliente@vicia2.es',
    telefono: '+34699000111',
    avatar_url: null,
    activo: true,
    fecha_alta: '2026-11-01T10:00:00+01:00',
    pendiente_registro: false,
  },
];

export const MOCK_CLIENTES: Usuario[] = [
  {
    id_usuario: 1,
    rol: 'CLIENTE',
    nombre: 'Alicia Demo',
    email: 'alicia@example.com',
    telefono: '+34622345678',
    avatar_url: null,
    activo: true,
    fecha_alta: '2026-11-01T10:00:00+01:00',
    pendiente_registro: false,
  },
  {
    id_usuario: 2,
    rol: 'CLIENTE',
    nombre: 'Bruno Demo',
    email: null,
    telefono: '+34633987654',
    avatar_url: null,
    activo: true,
    fecha_alta: '2026-11-15T12:00:00+01:00',
    pendiente_registro: true,
  },
];

function buildInitialReservas(): Reserva[] {
  const hoy = toDateInputValue();
  const manana = addDays(hoy, 1);

  return [
    {
      id_reserva: 1,
      codigo_ref: 'VC2A001',
      cliente: {
        id_usuario: 1,
        nombre: 'Alicia Demo',
        telefono: '+34622345678',
        pendiente_registro: false,
      },
      sala: { id_sala: 1, nombre: 'Sala PC 1', id_zona: 1, zona: 'Zona PC' },
      servicio: { id_servicio: 1, nombre: 'PC Gaming 60 min', id_zona: 1, zona: 'Zona PC' },
      estado: 'CONFIRMADA',
      origen: 'APP_MOVIL',
      inicio: `${hoy}T17:00:00+01:00`,
      fin: `${hoy}T18:00:00+01:00`,
      duracion_aplicada_min: 60,
      precio_aplicado: 8.5,
      fecha_creacion: `${hoy}T10:00:00+01:00`,
      cancelada_en: null,
      cancelada_por: null,
      motivo_cancelacion: null,
    },
    {
      id_reserva: 2,
      codigo_ref: 'VC2A002',
      cliente: {
        id_usuario: 1,
        nombre: 'Alicia Demo',
        telefono: '+34622345678',
        pendiente_registro: false,
      },
      sala: { id_sala: 1, nombre: 'Sala PC 1', id_zona: 1, zona: 'Zona PC' },
      servicio: { id_servicio: 1, nombre: 'PC Gaming 60 min', id_zona: 1, zona: 'Zona PC' },
      estado: 'PENDIENTE',
      origen: 'APP_MOVIL',
      inicio: `${hoy}T18:00:00+01:00`,
      fin: `${hoy}T19:00:00+01:00`,
      duracion_aplicada_min: 60,
      precio_aplicado: 8.5,
      fecha_creacion: `${hoy}T10:05:00+01:00`,
      cancelada_en: null,
      cancelada_por: null,
      motivo_cancelacion: null,
    },
    {
      id_reserva: 3,
      codigo_ref: 'VC2A003',
      cliente: {
        id_usuario: 2,
        nombre: 'Bruno Demo',
        telefono: '+34633987654',
        pendiente_registro: true,
      },
      sala: { id_sala: 4, nombre: 'Sala Consolas 1', id_zona: 2, zona: 'Zona Consolas' },
      servicio: { id_servicio: 2, nombre: 'Consola 60 min', id_zona: 2, zona: 'Zona Consolas' },
      estado: 'CONFIRMADA',
      origen: 'RECEPCION',
      inicio: `${hoy}T19:00:00+01:00`,
      fin: `${hoy}T20:00:00+01:00`,
      duracion_aplicada_min: 60,
      precio_aplicado: 12,
      fecha_creacion: `${hoy}T11:10:00+01:00`,
      cancelada_en: null,
      cancelada_por: null,
      motivo_cancelacion: null,
    },
    {
      id_reserva: 4,
      codigo_ref: 'VC2A004',
      cliente: {
        id_usuario: 1,
        nombre: 'Alicia Demo',
        telefono: '+34622345678',
        pendiente_registro: false,
      },
      sala: { id_sala: 5, nombre: 'Sala VIP', id_zona: 3, zona: 'Zona VIP' },
      servicio: { id_servicio: 3, nombre: 'Simulador Racing 60 min', id_zona: 3, zona: 'Zona VIP' },
      estado: 'COMPLETADA',
      origen: 'TELEFONO',
      inicio: `${hoy}T16:00:00+01:00`,
      fin: `${hoy}T17:00:00+01:00`,
      duracion_aplicada_min: 60,
      precio_aplicado: 15,
      fecha_creacion: `${hoy}T09:30:00+01:00`,
      cancelada_en: null,
      cancelada_por: null,
      motivo_cancelacion: null,
    },
    {
      id_reserva: 5,
      codigo_ref: 'VC2A005',
      cliente: {
        id_usuario: 2,
        nombre: 'Bruno Demo',
        telefono: '+34633987654',
        pendiente_registro: true,
      },
      sala: { id_sala: 2, nombre: 'Sala PC 2', id_zona: 1, zona: 'Zona PC' },
      servicio: { id_servicio: 1, nombre: 'PC Gaming 60 min', id_zona: 1, zona: 'Zona PC' },
      estado: 'CONFIRMADA',
      origen: 'RECEPCION',
      inicio: `${manana}T18:00:00+01:00`,
      fin: `${manana}T19:00:00+01:00`,
      duracion_aplicada_min: 60,
      precio_aplicado: 8.5,
      fecha_creacion: `${hoy}T12:00:00+01:00`,
      cancelada_en: null,
      cancelada_por: null,
      motivo_cancelacion: null,
    },
  ];
}

export const mockStore = {
  zonas: [...MOCK_ZONAS],
  servicios: MOCK_SERVICIOS.map((s) => ({ ...s, salas: [...s.salas] })),
  clientes: MOCK_CLIENTES.map((c) => ({ ...c })),
  reservas: buildInitialReservas(),
  nextReservaId: 6,
  nextServicioId: 5,
  nextClienteId: 3,
};

export function buildMockDisponibilidad(
  idServicio: number,
  fecha: string,
  idSalaFiltro?: number,
): DisponibilidadSala[] {
  const servicio = mockStore.servicios.find((s) => s.id_servicio === idServicio);
  if (!servicio) return [];

  const salas = idSalaFiltro
    ? servicio.salas.filter((s) => s.id_sala === idSalaFiltro)
    : servicio.salas;

  const horas = [16, 17, 18, 19, 20, 21];

  return salas.map((sala) => ({
    id_sala: sala.id_sala,
    sala: sala.nombre,
    franjas: horas.map((h) => {
      const inicio = `${fecha}T${String(h).padStart(2, '0')}:00:00+01:00`;
      const fin = `${fecha}T${String(h + 1).padStart(2, '0')}:00:00+01:00`;

      const ocupante = mockStore.reservas.find((r) => {
        if (r.estado.toUpperCase() === 'CANCELADA') return false;
        const rSalaId = typeof r.sala === 'string' ? undefined : r.sala.id_sala;
        if (rSalaId !== sala.id_sala) return false;
        return r.inicio.startsWith(`${fecha}T${String(h).padStart(2, '0')}:`);
      });

      return {
        inicio,
        fin,
        libre: !ocupante,
        ocupada_por: ocupante ? ocupante.origen : null,
      };
    }),
  }));
}

export function delay(ms = 180): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
