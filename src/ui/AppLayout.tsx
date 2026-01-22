import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftRight,
  BarChart3,
  Boxes,
  ChevronLeft,
  ChevronRight,
  Grid2x2,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  ReceiptText,
  Settings,
  Sun,
  Scissors,
  Users,
  Wallet
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { SidebarWidgetProvider } from './SidebarWidgetContext';
import { useThemeMode } from './ThemeModeProvider';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/novo-pedido', label: 'Novo pedido', icon: ReceiptText },
  { to: '/estoque', label: 'Estoque', icon: Package },
  { to: '/movimentos', label: 'Movimentos', icon: ArrowLeftRight },
  { to: '/insumos', label: 'Insumos', icon: Boxes },
  { to: '/clientes', label: 'Clientes', icon: Users },
  { to: '/contas-pagar', label: 'Contas a pagar', icon: Wallet },
  { to: '/contas-receber', label: 'Contas a receber', icon: Wallet },
  { to: '/novo-orcamento', label: 'Novo orcamento', icon: Grid2x2 },
  { to: '/retalhos', label: 'Retalhos', icon: Scissors },
  { to: '/relatorios', label: 'Relatorios', icon: BarChart3 },
  { to: '/configuracoes', label: 'Configuracoes', icon: Settings }
];

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarPinned, setSidebarPinned] = useState(true);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const { user, signOut } = useAuth();
  const { mode, toggleMode } = useThemeMode();
  const [sidebarContent, setSidebarContent] = useState<ReactNode | null>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const sidebarCollapsed = !sidebarPinned && !sidebarHovered;

  const activeMap = useMemo(() => {
    const path = location.pathname;
    return {
      '/': path === '/',
      '/novo-pedido': path.startsWith('/novo-pedido'),
      '/estoque': path.startsWith('/estoque'),
      '/movimentos': path.startsWith('/movimentos'),
      '/insumos': path.startsWith('/insumos'),
      '/clientes': path.startsWith('/clientes'),
      '/contas-pagar': path.startsWith('/contas-pagar'),
      '/contas-receber': path.startsWith('/contas-receber'),
      '/novo-orcamento': path.startsWith('/novo-orcamento'),
      '/retalhos': path.startsWith('/retalhos'),
      '/relatorios': path.startsWith('/relatorios'),
      '/configuracoes': path.startsWith('/configuracoes')
    };
  }, [location.pathname]);

  async function onSignOut() {
    await signOut();
    navigate('/login');
  }

  const drawerContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b px-4 py-4">
        <div className="paper-surface flex h-10 w-10 items-center justify-center rounded-xl border shadow-soft">
          <Grid2x2 className="nav-logo-icon h-5 w-5" />
        </div>
        <div>
          <div className="nav-text text-sm font-semibold text-gray-900">CapyWaveB</div>
          <div className="nav-sub text-xs text-gray-500">Operacao de cartonagem</div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarPinned((prev) => !prev)}
          className="sidebar-toggle ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-xs transition"
          aria-label={sidebarPinned ? 'Recolher menu' : 'Fixar menu aberto'}
          title={sidebarPinned ? 'Recolher menu' : 'Fixar menu aberto'}
        >
          {sidebarPinned ? <ChevronLeft className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
      </div>
      <nav className="px-3 py-3">
        <ul className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const selected = activeMap[item.to as keyof typeof activeMap];
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={(item as any).end}
                  className={`nav-link flex items-center gap-3 px-3 py-2 text-base font-medium ${
                    selected ? 'nav-link--active' : 'nav-link--idle'
                  }`}
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon className="nav-link__icon h-5 w-5" />
                  <span className="nav-text">{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
      {sidebarContent ? (
        <div className="px-4 pb-4">
          <div className="paper-surface rounded-xl border p-3 shadow-soft">
            {sidebarContent}
          </div>
        </div>
      ) : null}
      <div className="mt-auto px-4 pb-4">
        <button type="button" onClick={toggleMode} className="btn-ghost w-full justify-between">
          <span className="flex items-center gap-2">
            {mode === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            {mode === 'dark' ? 'Tema escuro' : 'Tema claro'}
          </span>
          <span className="nav-sub text-xs text-gray-500 dark:text-slate-400">Alternar</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-transparent">
      <aside
        className={`paper-surface app-sidebar hidden w-60 flex-col border-r md:flex no-print ${
          sidebarCollapsed ? 'sidebar-collapsed' : ''
        }`}
        onMouseEnter={() => setSidebarHovered(true)}
        onMouseLeave={() => setSidebarHovered(false)}
      >
        {drawerContent}
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="paper-surface app-topbar sticky top-0 z-30 flex h-16 items-center justify-between border-b px-4 no-print">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg border border-gray-200 p-2 text-gray-700 hover:bg-gray-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 md:hidden"
            aria-label="Abrir menu"
          >
            <Menu className="h-4 w-4" />
          </button>
          <div className="text-sm font-semibold text-gray-900">CapyWaveB</div>
          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 text-xs text-gray-500 sm:flex">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>{user?.email ?? 'Sessao ativa'}</span>
            </div>
            <button type="button" onClick={onSignOut} className="btn-ghost">
              <LogOut className="h-4 w-4" />
              Sair
            </button>
          </div>
        </header>

        <SidebarWidgetProvider setSidebarContent={setSidebarContent}>
          <main className="flex-1 px-4 py-6 md:px-6">
            <div className="mx-auto w-full max-w-5xl">
              <Outlet />
            </div>
          </main>
        </SidebarWidgetProvider>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            className="absolute inset-0 bg-black/40"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="app-sidebar relative z-50 w-64 max-w-[80%] border-r border-gray-200 bg-white shadow-lg dark:border-slate-800 dark:bg-slate-900">
            {drawerContent}
          </aside>
        </div>
      ) : null}
    </div>
  );
}
