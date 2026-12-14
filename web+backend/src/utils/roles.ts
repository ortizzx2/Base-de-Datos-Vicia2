import type { RolUsuario } from '../types';

const ROLES_CLIENTE = new Set(['cliente', 'user', 'usuario', 'customer']);
const ROLES_ADMIN = new Set(['admin', 'administrador', 'superadmin']);
const ROLES_PERSONAL = new Set([
  'admin',
  'administrador',
  'superadmin',
  'empleado',
  'trabajador',
  'staff',
  'recepcion',
  'recepcionista',
  'encargado',
]);

export function normalizarRol(rol: RolUsuario | undefined | null): string {
  return (rol ?? '').trim().toLowerCase();
}

/**
 * Devuelve true si el rol corresponde a personal autorizado de Salón Gaming Vicia2.
 * Bloquea explícitamente a clientes normales.
 */
export function esPersonalVicia2(rol: RolUsuario | undefined | null): boolean {
  const norm = normalizarRol(rol);
  if (!norm || ROLES_CLIENTE.has(norm)) return false;
  return ROLES_PERSONAL.has(norm);
}

export function esAdmin(rol: RolUsuario | undefined | null): boolean {
  return ROLES_ADMIN.has(normalizarRol(rol));
}

export function etiquetaRol(rol: RolUsuario | undefined | null): string {
  const norm = normalizarRol(rol);
  if (ROLES_ADMIN.has(norm)) return 'Administrador';
  if (norm === 'empleado' || norm === 'trabajador' || norm === 'staff') return 'Empleado';
  if (norm === 'recepcion' || norm === 'recepcionista') return 'Recepción';
  if (norm === 'encargado') return 'Encargado';
  if (ROLES_CLIENTE.has(norm)) return 'Cliente';
  return rol || 'Personal';
}
