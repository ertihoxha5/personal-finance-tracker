import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import {
  AccountOverview,
  BudgetOverview,
} from '../components/dashboard/FinancialDetails.jsx'
import { listBudgets } from '../api/budgets.js'
import { getNetWorth, listAccounts } from '../api/accounts.js'
import { reportExport } from '../api/exports.js'
import CsvDownload from '../components/CsvDownload.jsx'
import { useDashboard } from '../hooks/useDashboard.js'
import { useLoad } from '../hooks/useLoad.js'
import NetWorthCard from '../components/NetWorthCard.jsx'
import MonthPicker from '../components/dashboard/MonthPicker.jsx'
import SummaryCards from '../components/dashboard/SummaryCards.jsx'
import IncomeExpenseChart from '../components/dashboard/IncomeExpenseChart.jsx'
import CategoryBreakdown from '../components/dashboard/CategoryBreakdown.jsx'
import RecentTransactions from '../components/dashboard/RecentTransactions.jsx'
import {
  DashboardEmpty,
  DashboardError,
  DashboardLoading,
} from '../components/dashboard/DashboardStates.jsx'

export default function Dashboard() {
  // null until the user picks one: the server then answers with the latest month that has data.
  const [chosen, setChosen] = useState(null)
  const { status, data, error, retry } = useDashboard(chosen)
  const month = chosen ?? data?.month ?? ''
  const months = data?.availableMonths ?? (month ? [month] : [])
  // Re-read on every visit, so it reflects mutations made on the Accounts page.
  const netWorth = useLoad(getNetWorth, 'net-worth')

  const accounts = useLoad(listAccounts, 'dashboard-accounts')
  const budgets = useLoad(
    () => (month ? listBudgets(month) : Promise.resolve(null)),
    month,
  )

  return (
    <section className="dashboard" aria-label="Financial overview">
      <PageHeader
        title="Overview"
        description="A clear picture of your money, month by month."
      >
        <MonthPicker
          months={months}
          value={month}
          onChange={setChosen}
          disabled={!data}
        />
        <Link className="button" to="/transactions?new=1">
          <Plus size={15} aria-hidden="true" />
          Add transaction
        </Link>
      </PageHeader>
      <div className="dashboard-metrics">
        <NetWorthCard net={netWorth} label="Total balance" />
        {data && data.month === month && status !== 'error' && (
          <SummaryCards summary={data.summary} previous={data.previous} />
        )}
      </div>
      {status === 'loading' && <DashboardLoading />}
      {status === 'error' && (
        <DashboardError message={error.message} onRetry={retry} />
      )}
      {status === 'empty' && <DashboardEmpty month={month} />}
      {(status === 'success' || status === 'empty') && data.month === month && (
        <>
          <div className="dashboard-grid">
            <IncomeExpenseChart trend={data.trend} />
            {month && <CategoryBreakdown key={month} month={month} />}
          </div>
          <div className="dashboard-secondary">
            <RecentTransactions transactions={data.recentTransactions} />
            <div className="dashboard-side">
              <BudgetOverview budgets={budgets} />
              <AccountOverview accounts={accounts} />
            </div>
          </div>
        </>
      )}
      <details className="card dashboard-export">
        <summary>Export monthly report</summary>
        <CsvDownload
          key={month}
          defaultFilename={`monthly-report-${month}.csv`}
          label="Download report CSV"
          disabled={
            !data ||
            data.month !== month ||
            !['success', 'empty'].includes(status)
          }
          buildExport={() => reportExport(data)}
        />
      </details>
    </section>
  )
}
