import { useEffect, useMemo, useState } from 'react';
import type { ChangeEvent } from 'react';
import { AlertTriangle, DollarSign, ListChecks, Package } from 'lucide-react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';
import type { AccountPayable, AccountReceivable } from '../lib/types';
import {
  ensureTodayTasks,
  getSalesSummaryLastNDays,
  getTodayTasks,
  listAccountsPayable,
  listAccountsReceivable,
  listProducts,
  setTaskDone
} from '../lib/db';
import { readCompanySettings } from '../lib/companySettings';
import PageHeader from '../ui/PageHeader';
import MetricCard from '../ui/MetricCard';
import SectionCard from '../ui/SectionCard';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const DEFAULT_TASKS = [
  'Ver pedidos pagos',
  'Separar produtos',
  'Embalar',
  'Postar pedidos',
  'Enviar msg automática',
  'Atualizar estoque'
];

function fmtBRL(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function isOverdueRow(row: { due_date: string; status: string }) {
  if (row.status === 'paid') return false;
  const due = new Date(`${row.due_date}T00:00:00`);
  const today = new Date();
  return due.getTime() < new Date(today.toDateString()).getTime();
}

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [tasks, setTasks] = useState<Array<{ id: string; task_name: string; done: boolean }>>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [payables, setPayables] = useState<AccountPayable[]>([]);
  const [receivables, setReceivables] = useState<AccountReceivable[]>([]);
  const companySettings = readCompanySettings();
  const [day, setDay] = useState<{ gross: number; net_est: number; count: number } | null>(null);
  const [month, setMonth] = useState<{ gross: number; net_est: number; count: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function refresh() {
    setErr(null);
    setLoading(true);
    try {
      await ensureTodayTasks(DEFAULT_TASKS);
      const [t, p, s1, s30, ap, ar] = await Promise.all([
        getTodayTasks(),
        listProducts(),
        getSalesSummaryLastNDays(1),
        getSalesSummaryLastNDays(30),
        listAccountsPayable(),
        listAccountsReceivable()
      ]);
      setTasks(t);
      setProducts(p);
      setDay(s1);
      setMonth(s30);
      setPayables(ap);
      setReceivables(ar);
    } catch (e: any) {
      setErr(e?.message ?? 'Erro ao carregar dados.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  const lowStock = useMemo(() => {
    return products
      .filter((p: any) => (p.stock_quantity ?? 0) <= (p.min_stock_level ?? 1))
      .sort((a: any, b: any) => (a.stock_quantity ?? 0) - (b.stock_quantity ?? 0));
  }, [products]);

  const tasksDone = tasks.filter((t) => t.done).length;
  const tasksTotal = tasks.length;
  const tasksPending = tasks.filter((t) => !t.done);
  const tasksCompleted = tasks.filter((t) => t.done);
  const progressPct = tasksTotal ? Math.round((tasksDone / tasksTotal) * 100) : 0;

  const lowStockCritical = lowStock.filter((p: any) => (p.stock_quantity ?? 0) <= 0);
  const lowStockWarning = lowStock.filter((p: any) => (p.stock_quantity ?? 0) > 0);

  const effectiveTaxRateValue = useMemo(
    () => companySettings.tax_cbs + companySettings.tax_ibs + companySettings.tax_is,
    [companySettings.tax_cbs, companySettings.tax_ibs, companySettings.tax_is]
  );
  const effectiveTaxRate = useMemo(() => effectiveTaxRateValue.toFixed(2), [effectiveTaxRateValue]);
  const isHighTaxRate = effectiveTaxRateValue >= 20;

  const payableStats = useMemo(() => {
    let open = 0;
    let paid = 0;
    let overdue = 0;
    for (const row of payables) {
      const value = Number(row.amount ?? 0);
      if (row.status === 'paid') {
        paid += value;
      } else if (isOverdueRow(row)) {
        overdue += value;
      } else {
        open += value;
      }
    }
    return { open, paid, overdue };
  }, [payables]);

  const receivableStats = useMemo(() => {
    let open = 0;
    let paid = 0;
    let overdue = 0;
    for (const row of receivables) {
      const value = Number(row.amount ?? 0);
      if (row.status === 'paid') {
        paid += value;
      } else if (isOverdueRow(row)) {
        overdue += value;
      } else {
        open += value;
      }
    }
    return { open, paid, overdue };
  }, [receivables]);

  const overduePayables = useMemo(() => payables.filter((row) => isOverdueRow(row)), [payables]);
  const overdueReceivables = useMemo(() => receivables.filter((row) => isOverdueRow(row)), [receivables]);

  const payableChart = useMemo(
    () => ({
      labels: ['Aberto', 'Atrasado', 'Pago'],
      datasets: [
        {
          label: 'Contas a pagar',
          data: [payableStats.open, payableStats.overdue, payableStats.paid],
          backgroundColor: ['rgba(59, 130, 246, 0.5)', 'rgba(239, 68, 68, 0.6)', 'rgba(16, 185, 129, 0.6)']
        }
      ]
    }),
    [payableStats]
  );

  const receivableChart = useMemo(
    () => ({
      labels: ['Aberto', 'Atrasado', 'Recebido'],
      datasets: [
        {
          label: 'Contas a receber',
          data: [receivableStats.open, receivableStats.overdue, receivableStats.paid],
          backgroundColor: ['rgba(14, 116, 144, 0.6)', 'rgba(239, 68, 68, 0.6)', 'rgba(34, 197, 94, 0.6)']
        }
      ]
    }),
    [receivableStats]
  );

  async function toggleTask(id: string, done: boolean) {
    await setTaskDone(id, done);
    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done } : t)));
  }

  function handleTaskToggle(id: string, current: boolean, e: ChangeEvent<HTMLInputElement>) {
    const next = e.currentTarget.checked;
    toggleTask(id, next ?? !current);
  }

  function handleRefresh() {
    if (!loading) {
      refresh();
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Dashboard"
        subtitle="Abra aqui todo dia e siga a operacao sem falha."
        actions={
          <button className="btn-ghost hover-lift" type="button" onClick={handleRefresh} disabled={loading}>
            {loading ? 'Atualizando...' : 'Atualizar'}
          </button>
        }
      />

      {err ? (
        <div className="rounded-lg border border-red- bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-900/30 dark:text-red-200 animate-fade-in">
          {err}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="space-y-2 hover-lift">
          <MetricCard
            title="Hoje"
            value={loading ? '—' : day ? fmtBRL(day.gross) : '—'}
            subtitle={`Lucro estimado: ${day ? fmtBRL(day.net_est) : '—'} • Vendas: ${day ? day.count : '—'}`}
            icon={<DollarSign className="h-4 w-4" />}
          />
          <div className="flex flex-wrap gap-2">
            <span className="status-badge status-badge--info">
              Vendas: {day ? day.count : '—'}
            </span>
            <span className="status-badge status-badge--success">
              Lucro: {day ? fmtBRL(day.net_est) : '—'}
            </span>
          </div>
        </div>
        <div className="space-y-2 hover-lift">
          <MetricCard
            title="Ultimos 30 dias"
            value={loading ? '—' : month ? fmtBRL(month.gross) : '—'}
            subtitle={`Lucro estimado: ${month ? fmtBRL(month.net_est) : '—'} • Vendas: ${month ? month.count : '—'}`}
            icon={<DollarSign className="h-4 w-4" />}
          />
          <div className="flex flex-wrap gap-2">
            <span className="status-badge status-badge--info">
              Vendas: {month ? month.count : '—'}
            </span>
            <span className="status-badge status-badge--success">
              Lucro: {month ? fmtBRL(month.net_est) : '—'}
            </span>
          </div>
        </div>
        <div className="space-y-2 hover-lift">
          <MetricCard
            title="Estoque critico"
            value={loading ? '—' : String(lowStock.length)}
            subtitle="Itens com estoque menor ou igual ao minimo"
            icon={<Package className="h-4 w-4" />}
          />
          <div className="flex flex-wrap gap-2">
            <span className="status-badge status-badge--error">
              Sem estoque: {lowStockCritical.length}
            </span>
            <span className="status-badge status-badge--warning">
              Baixo: {lowStockWarning.length}
            </span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-12">
        <div className="md:col-span-8">
          <SectionCard
            title="Tarefas de hoje"
            action={
              <div className="flex items-center gap-2">
                <span className="status-badge status-badge--info">
                  {tasksDone}/{tasksTotal} concluidas
                </span>
                <ListChecks className="h-4 w-4 text-gray-500 dark:text-slate-400" />
              </div>
            }
          >
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                  Progresso do dia
                </div>
                <div className="progress-bar mt-2">
                  <div
                    className="progress-bar__fill"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
              <div>
                {loading ? (
                  <div className="space-y-2">
                    <div className="loading-skeleton h-8 rounded-lg" />
                    <div className="loading-skeleton h-8 rounded-lg" />
                    <div className="loading-skeleton h-8 rounded-lg" />
                  </div>
                ) : tasks.length ? (
                  <div className="space-y-4">
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                        Pendentes ({tasksPending.length})
                      </div>
                      <ul className="mt-2 space-y-2">
                        {tasksPending.map((t) => (
                          <li key={t.id} className="flex items-center gap-3 hover-lift">
                            <input
                              type="checkbox"
                              checked={t.done}
                              onChange={(e) => handleTaskToggle(t.id, t.done, e)}
                              className="focus-ring h-4 w-4 rounded border-gray-300 text-cyan-500 dark:border-slate-700 dark:bg-slate-900"
                            />
                            <span className="text-sm text-gray-800 dark:text-slate-200">{t.task_name}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                        Concluidas ({tasksCompleted.length})
                      </div>
                      <ul className="mt-2 space-y-2">
                        {tasksCompleted.map((t) => (
                          <li key={t.id} className="flex items-center gap-3 hover-lift">
                            <input
                              type="checkbox"
                              checked={t.done}
                              onChange={(e) => handleTaskToggle(t.id, t.done, e)}
                              className="focus-ring h-4 w-4 rounded border-gray-300 text-cyan-500 dark:border-slate-700 dark:bg-slate-900"
                            />
                            <span className="text-sm text-gray-500 line-through dark:text-slate-400">
                              {t.task_name}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <div className="text-sm text-gray-500 dark:text-slate-400">Nenhuma tarefa carregada.</div>
                )}
              </div>
            </div>
          </SectionCard>
        </div>
        <div className="md:col-span-4">
          <SectionCard title="Alertas" action={<AlertTriangle className="h-4 w-4 text-gray-500 dark:text-slate-400" />}>
            <div className="space-y-3">
              {loading ? (
                <div className="space-y-2">
                  <div className="loading-skeleton h-16 rounded-lg" />
                  <div className="loading-skeleton h-16 rounded-lg" />
                </div>
              ) : lowStock.length === 0 ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900/60 dark:bg-emerald-900/30 animate-fade-in">
                  <div className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                    Nenhum estoque critico
                  </div>
                  <div className="text-xs text-emerald-700 dark:text-emerald-200">Tudo dentro do minimo.</div>
                </div>
              ) : (
                <>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                    Criticos ({lowStockCritical.length})
                  </div>
                  {lowStockCritical.slice(0, 3).map((p: any) => (
                    <div
                      key={p.id}
                      className="alert-item alert-item--urgent animate-fade-in"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-semibold uppercase text-red-700 dark:text-red-200">Critico</div>
                        <div className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                          {p.name} {p.sku ? `• ${p.sku}` : ''}
                        </div>
                        <div className="text-xs text-gray-600 dark:text-slate-300">
                          Estoque: <span className="font-semibold">{p.stock_quantity ?? 0}</span> • Minimo:{' '}
                          <span className="font-semibold">{p.min_stock_level ?? 0}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                    Atencao ({lowStockWarning.length})
                  </div>
                  {lowStockWarning.slice(0, 5).map((p: any) => (
                    <div
                      key={p.id}
                      className="alert-item animate-fade-in"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-semibold uppercase text-amber-700 dark:text-amber-200">
                          Atencao
                        </div>
                        <div className="text-sm font-semibold text-gray-900 dark:text-slate-100">
                          {p.name} {p.sku ? `• ${p.sku}` : ''}
                        </div>
                        <div className="text-xs text-gray-600 dark:text-slate-300">
                          Estoque: <span className="font-semibold">{p.stock_quantity ?? 0}</span> • Minimo:{' '}
                          <span className="font-semibold">{p.min_stock_level ?? 0}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </>
              )}

              {!loading ? (
                <>
                  <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
                    Atrasos financeiros
                  </div>
                  {!overduePayables.length && !overdueReceivables.length ? (
                    <div className="alert-item alert-item--success animate-fade-in">
                      <div className="text-sm font-semibold text-emerald-800">Sem atrasos</div>
                      <div className="text-xs text-emerald-700">Contas em dia.</div>
                    </div>
                  ) : (
                    <>
                      {overduePayables.slice(0, 2).map((row) => (
                        <div key={row.id} className="alert-item alert-item--urgent animate-fade-in">
                          <div className="text-xs font-semibold uppercase text-red-700">Conta a pagar atrasada</div>
                          <div className="text-sm font-semibold text-gray-900">{row.vendor_name}</div>
                          <div className="text-xs text-gray-600">
                            Venceu em {new Date(row.due_date).toLocaleDateString('pt-BR')} •{' '}
                            {fmtBRL(Number(row.amount ?? 0))}
                          </div>
                        </div>
                      ))}
                      {overdueReceivables.slice(0, 2).map((row) => (
                        <div key={row.id} className="alert-item animate-fade-in">
                          <div className="text-xs font-semibold uppercase text-amber-700">Conta a receber atrasada</div>
                          <div className="text-sm font-semibold text-gray-900">{row.customer_name}</div>
                          <div className="text-xs text-gray-600">
                            Venceu em {new Date(row.due_date).toLocaleDateString('pt-BR')} •{' '}
                            {fmtBRL(Number(row.amount ?? 0))}
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </>
              ) : null}
            </div>
          </SectionCard>
        </div>
      </div>

      <SectionCard title="Financeiro em aberto">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="chart-container">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Contas a pagar</div>
            <div className="mt-2 h-48">
              <Bar data={payableChart} options={{ responsive: true, maintainAspectRatio: false }} />
            </div>
          </div>
          <div className="chart-container">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500">Contas a receber</div>
            <div className="mt-2 h-48">
              <Bar data={receivableChart} options={{ responsive: true, maintainAspectRatio: false }} />
            </div>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Resumo do dia" >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="metric-card">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Tarefas
            </div>
            <div className="metric-card__value">
              {tasksDone} de {tasksTotal}
            </div>
            <div className="text-sm text-gray-500 dark:text-slate-400">Pendentes: {tasksPending.length}</div>
          </div>
          <div className="metric-card">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Estoque critico
            </div>
            <div className="metric-card__value">{lowStock.length}</div>
            <div className="text-sm text-gray-500 dark:text-slate-400">Sem estoque: {lowStockCritical.length}</div>
          </div>
          <div className="metric-card">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Vendas hoje
            </div>
            <div className="metric-card__value">{day ? day.count : '—'}</div>
            <div className="text-sm text-gray-500 dark:text-slate-400">
              Receita: {day ? fmtBRL(day.gross) : '—'}
            </div>
          </div>
          <div className="metric-card">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-slate-400">
              Impostos do dia
            </div>
            <div className="mt-2 space-y-2">
              <div className="flex items-center justify-between text-xs text-gray-500 dark:text-slate-400">
                <span>Aliquota combinada</span>
                <span className={isHighTaxRate ? 'text-red-600 dark:text-red-300 font-semibold' : ''}>
                  {effectiveTaxRate}%
                </span>
              </div>
              <div className="text-[10px] text-gray-400 dark:text-slate-500">
                CBS {companySettings.tax_cbs}% • IBS {companySettings.tax_ibs}% • IS {companySettings.tax_is}%
              </div>
              <div className="text-[10px] text-gray-400 dark:text-slate-500">
                Valores definidos em Configuracoes.
              </div>
            </div>
          </div>
        </div>
      </SectionCard>

      <p className="text-xs text-gray-500 dark:text-slate-400">
        Nota: lucro e estimado com a taxa do canal padrao quando nao informado no pedido.
      </p>
    </div>
  );
}