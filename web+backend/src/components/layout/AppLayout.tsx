import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Sparkles,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { USE_MOCK_API } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatDateLong, getInitials } from '../../utils/format';
import { etiquetaRol } from '../../utils/roles';

const NAV_ITEMS = [
  { to: '/', label: 'Resumen diario', icon: LayoutDashboard, end: true },
  { to: '/reservas', label: 'Agenda y reservas', icon: CalendarDays, end: false },
  { to: '/clientes', label: 'Clientes', icon: Users, end: false },
  { to: '/catalogo', label: 'Servicios y salas', icon: Gamepad2, end: false },
  { to: '/perfil', label: 'Mi perfil', icon: UserCircle, end: false },
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Resumen diario',
  '/reservas': 'Agenda y Gestión de Reservas',
  '/clientes': 'Directorio de Clientes',
  '/catalogo': 'Servicios, Zonas y Salas',
  '/perfil': 'Mi Perfil',
};

export function AppLayout() {
  const { usuario, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const pageTitle = ROUTE_TITLES[location.pathname] ?? 'Panel de gestión';

  const handleQuickNewReserva = () => {
    navigate('/reservas?nueva=1');
  };

  return (
    <div className="flex min-h-screen bg-vicia-bg text-zinc-900">
      {/* Backdrop móvil/tablet */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-zinc-950/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar fija en desktop, deslizable en tablet/móvil */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-zinc-200/80 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="flex h-16 items-center justify-between border-b border-zinc-100 px-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-vicia-primary text-white shadow-sm">
              <Gamepad2 className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-extrabold leading-tight tracking-tight text-zinc-900">
                Vicia<span className="text-vicia-primary">2</span>
              </p>
              <p className="text-[11px] font-medium text-zinc-500">Backoffice Personal</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 lg:hidden"
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navegación */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-control px-3.5 py-2.5 text-sm font-semibold transition ${
                    isActive
                      ? 'bg-vicia-soft text-vicia-primary'
                      : 'text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900'
                  }`
                }
              >
                <Icon className="h-[18px] w-[18px] shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Horario e info rápida */}
        <div className="mx-3 mb-3 rounded-control border border-vicia-accent/20 bg-vicia-soft/60 p-3.5">
          <p className="text-xs font-bold text-vicia-primary">Salón Gaming Vicia2</p>
          <p className="mt-0.5 text-xs text-zinc-600">Horario habitual: L-D 16:00 a 22:00h</p>
        </div>

        {/* Usuario conectado */}
        <div className="border-t border-zinc-100 p-3">
          <div className="flex items-center gap-3 rounded-control p-2">
            {usuario?.avatar_url ? (
              <img
                src={usuario.avatar_url}
                alt={usuario.nombre}
                className="h-9 w-9 rounded-full object-cover ring-2 ring-vicia-soft"
              />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-vicia-primary text-xs font-bold text-white">
                {getInitials(usuario?.nombre ?? 'V2')}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-zinc-900">{usuario?.nombre}</p>
              <p className="truncate text-xs text-zinc-500">{etiquetaRol(usuario?.rol)}</p>
            </div>
            <button
              type="button"
              onClick={() => logout()}
              title="Cerrar sesión"
              className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Contenido principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra superior */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-zinc-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base font-bold text-zinc-900 sm:text-lg">{pageTitle}</h1>
              <p className="hidden text-xs text-zinc-500 sm:block">{formatDateLong()}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {USE_MOCK_API && (
              <span
                title="Los datos se están simulando en memoria porque VITE_USE_MOCK=true"
                className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 sm:inline-flex"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Modo Demo (Mock)
              </span>
            )}

            <button
              type="button"
              onClick={handleQuickNewReserva}
              className="vicia-btn-primary px-3.5 py-2 text-xs sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Nueva reserva</span>
              <span className="sm:hidden">Reservar</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
