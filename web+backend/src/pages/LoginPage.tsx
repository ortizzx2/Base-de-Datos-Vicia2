import React, { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Gamepad2, Lock, Mail, Sparkles } from 'lucide-react';
import { USE_MOCK_API } from '../api/client';
import { getApiErrorMessage, useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (isAuthenticated) {
    return <Navigate to={from} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg('Introduce tu correo electrónico y contraseña.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, 'No se pudo iniciar sesión.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-vicia-bg px-4 py-10">
      <div className="w-full max-w-md">
        {/* Cabecera de marca */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-vicia-primary text-white shadow-lg shadow-vicia-primary/25">
            <Gamepad2 className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-zinc-900">
            Salón Gaming <span className="text-vicia-primary">Vicia2</span>
          </h1>
          <p className="mt-1.5 text-sm text-zinc-500">
            Panel de gestión interna exclusivo para personal autorizado
          </p>
        </div>

        {/* Tarjeta de login */}
        <div className="vicia-card p-6 sm:p-8">
          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-control border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-zinc-700">
                Correo electrónico
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="trabajador@vicia2.es"
                  className="vicia-input pl-10"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-zinc-700">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="vicia-input pl-10 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="vicia-btn-primary w-full py-3"
            >
              {submitting ? 'Verificando acceso...' : 'Iniciar sesión'}
            </button>
          </form>

          {USE_MOCK_API && (
            <div className="mt-6 rounded-control border border-vicia-accent/30 bg-vicia-soft/60 p-3.5 text-xs text-zinc-700">
              <p className="mb-1.5 flex items-center gap-1.5 font-bold text-vicia-primary">
                <Sparkles className="h-3.5 w-3.5" />
                Modo Demo activo (VITE_USE_MOCK=true)
              </p>
              <ul className="space-y-1">
                <li>
                  <span className="font-semibold">Admin:</span> <code>admin@vicia2.es</code> (clave: cualquiera ≥ 4 chars)
                </li>
                <li>
                  <span className="font-semibold">Recepción:</span> <code>recepcion@vicia2.es</code>
                </li>
                <li>
                  <span className="font-semibold">Cliente (bloqueado):</span> <code>cliente@vicia2.es</code>
                </li>
              </ul>
            </div>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-zinc-400">
          Salón Gaming Vicia2 · Simulación, VR y eSports · L-D 16:00–22:00h
        </p>
      </div>
    </div>
  );
}
