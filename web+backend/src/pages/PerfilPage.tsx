import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  Save,
  Shield,
  User,
} from 'lucide-react';
import { getApiErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import {
  esTelefonoE164Valido,
  formatDate,
  getInitials,
  normalizarTelefonoE164,
} from '../utils/format';
import { etiquetaRol } from '../utils/roles';

export function PerfilPage() {
  const { usuario, setUsuarioLocal, logout } = useAuth();
  const toast = useToast();

  const [nombre, setNombre] = useState(usuario?.nombre ?? '');
  const [email, setEmail] = useState(usuario?.email ?? '');
  const [telefono, setTelefono] = useState(usuario?.telefono ?? '');
  const [avatarUrl, setAvatarUrl] = useState(usuario?.avatar_url ?? '');
  const [saving, setSaving] = useState(false);

  const [passActual, setPassActual] = useState('');
  const [passNueva, setPassNueva] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  useEffect(() => {
    if (usuario) {
      setNombre(usuario.nombre);
      setEmail(usuario.email ?? '');
      setTelefono(usuario.telefono ?? '');
      setAvatarUrl(usuario.avatar_url ?? '');
    }
  }, [usuario]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const telNorm = normalizarTelefonoE164(telefono);
    if (!nombre.trim() || !email.trim()) {
      toast.warning('El nombre y el correo electrónico son obligatorios.');
      return;
    }
    if (!esTelefonoE164Valido(telNorm)) {
      toast.warning('El teléfono debe estar en formato E.164 (ej. +34600112233).');
      return;
    }

    setSaving(true);
    try {
      const updated = await authService.updateMe({
        nombre: nombre.trim(),
        email: email.trim(),
        telefono: telNorm,
        avatar_url: avatarUrl.trim() || null,
      });
      setUsuarioLocal(updated);
      toast.success('Tu perfil se ha actualizado correctamente.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo actualizar tu perfil.'));
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passActual || passNueva.length < 8) {
      toast.warning('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }

    setSavingPass(true);
    try {
      await authService.updatePassword({
        password_actual: passActual,
        password_nueva: passNueva,
      });
      setPassActual('');
      setPassNueva('');
      toast.success('Contraseña actualizada correctamente.');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo cambiar la contraseña.'));
    } finally {
      setSavingPass(false);
    }
  };

  if (!usuario) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-extrabold text-zinc-900">Mi perfil</h2>
        <p className="text-sm text-zinc-500">
          Consulta y actualiza tus datos de personal en Salón Gaming Vicia2
        </p>
      </div>

      {/* Tarjeta resumen */}
      <div className="vicia-card flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          {usuario.avatar_url ? (
            <img
              src={usuario.avatar_url}
              alt={usuario.nombre}
              className="h-16 w-16 rounded-2xl object-cover ring-4 ring-vicia-soft"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-vicia-primary text-lg font-extrabold text-white shadow-sm">
              {getInitials(usuario.nombre)}
            </div>
          )}

          <div>
            <h3 className="text-lg font-bold text-zinc-900">{usuario.nombre}</h3>
            <p className="text-sm text-zinc-500">{usuario.email}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-vicia-soft px-2.5 py-0.5 text-xs font-semibold text-vicia-primary">
                <Shield className="h-3.5 w-3.5" />
                {etiquetaRol(usuario.rol)}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                <Calendar className="h-3.5 w-3.5" />
                Alta: {formatDate(usuario.fecha_alta)}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => logout()}
          className="inline-flex items-center gap-2 rounded-control border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
        >
          <LogOut className="h-4 w-4" />
          Cerrar sesión
        </button>
      </div>

      {/* Datos personales */}
      <div className="vicia-card p-6">
        <h4 className="mb-4 text-base font-bold text-zinc-900">Datos personales</h4>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="perfil-nombre" className="mb-1.5 block text-sm font-semibold text-zinc-700">
                Nombre completo
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  id="perfil-nombre"
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  className="vicia-input pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="perfil-email" className="mb-1.5 block text-sm font-semibold text-zinc-700">
                Correo electrónico
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  id="perfil-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="vicia-input pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="perfil-telefono" className="mb-1.5 block text-sm font-semibold text-zinc-700">
                Teléfono (E.164)
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  id="perfil-telefono"
                  type="tel"
                  required
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="+34600112233"
                  className="vicia-input pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="perfil-avatar" className="mb-1.5 block text-sm font-semibold text-zinc-700">
                URL de avatar (opcional)
              </label>
              <div className="relative">
                <ImageIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  id="perfil-avatar"
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://..."
                  className="vicia-input pl-10"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-zinc-100 pt-4">
            <button type="submit" disabled={saving} className="vicia-btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Guardando cambios...' : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>

      {/* Cambiar contraseña */}
      <div className="vicia-card p-6">
        <h4 className="mb-4 text-base font-bold text-zinc-900">Seguridad · Cambiar contraseña</h4>
        <form onSubmit={handlePasswordSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pass-actual" className="mb-1.5 block text-sm font-semibold text-zinc-700">
                Contraseña actual
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  id="pass-actual"
                  type="password"
                  required
                  value={passActual}
                  onChange={(e) => setPassActual(e.target.value)}
                  className="vicia-input pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="pass-nueva" className="mb-1.5 block text-sm font-semibold text-zinc-700">
                Nueva contraseña (mín. 8 caracteres)
              </label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  id="pass-nueva"
                  type="password"
                  required
                  minLength={8}
                  value={passNueva}
                  onChange={(e) => setPassNueva(e.target.value)}
                  className="vicia-input pl-10"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end border-t border-zinc-100 pt-4">
            <button type="submit" disabled={savingPass} className="vicia-btn-soft">
              <KeyRound className="h-4 w-4" />
              {savingPass ? 'Actualizando...' : 'Actualizar contraseña'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
