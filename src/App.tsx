import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './lib/auth';
import AppLayout from './ui/AppLayout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import NewSalePage from './pages/NewSalePage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import CartonQuotePage from './pages/CartonQuotePage';
import ScrapsPage from './pages/ScrapsPage';
import InventoryPage from './pages/InventoryPage';
import StockMovementsPage from './pages/StockMovementsPage';
import SuppliesPage from './pages/SuppliesPage';
import AccountsPayablePage from './pages/AccountsPayablePage';
import AccountsReceivablePage from './pages/AccountsReceivablePage';
import CustomersPage from './pages/CustomersPage';
import OpeningSplash from './components/OpeningSplash';

function Protected({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-sm text-gray-600">Carregando...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  const [showSplash, setShowSplash] = useState(true);

  return (
    <AuthProvider>
      {showSplash ? <OpeningSplash onComplete={() => setShowSplash(false)} /> : null}
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/"
          element={
            <Protected>
              <AppLayout />
            </Protected>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="novo-pedido" element={<NewSalePage />} />
          <Route path="estoque" element={<InventoryPage />} />
          <Route path="movimentos" element={<StockMovementsPage />} />
          <Route path="insumos" element={<SuppliesPage />} />
          <Route path="clientes" element={<CustomersPage />} />
          <Route path="contas-pagar" element={<AccountsPayablePage />} />
          <Route path="contas-receber" element={<AccountsReceivablePage />} />
          <Route path="novo-orcamento" element={<CartonQuotePage />} />
          <Route path="retalhos" element={<ScrapsPage />} />
          <Route path="relatorios" element={<ReportsPage />} />
          <Route path="configuracoes" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
