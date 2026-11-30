import { Link } from 'react-router-dom'
import { Landmark } from 'lucide-react'
import { barPercent, statusText } from '../../api/budgets.js'
import { categoryLabel } from '../../lib/labels.js'
import { formatMoney } from '../../lib/money.js'

function LoadState({ source, empty, children }) {
  if (source.status === 'error')
    return (
      <div role="alert">
        <p className="field-error">{source.error.message}</p>
        <button className="link-button" type="button" onClick={source.reload}>
          Try again
        </button>
      </div>
    )
  if (!source.data)
    return (
      <p role="status" className="field-hint">
        Loading...
      </p>
    )
  return children(source.data, empty)
}

export function AccountOverview({ accounts }) {
  return (
    <section className="card">
      <div className="card-heading">
        <h3>Your accounts</h3>
        <Link to="/accounts">Manage accounts →</Link>
      </div>
      <LoadState source={accounts}>
        {(data) =>
          data.length === 0 ? (
            <p className="field-hint">
              Add an account to start tracking your balance.
            </p>
          ) : (
            <ul className="account-preview">
              {data.map((a) => (
                <li key={a.id}>
                  <div className="account-preview-name">
                    <div className="account-preview-icon">
                      <Landmark size={17} aria-hidden="true" />
                    </div>
                    <span>
                      <strong>{a.name}</strong>
                      <small>
                        {a.type.charAt(0).toUpperCase() + a.type.slice(1)} ·{' '}
                        {a.currency}
                      </small>
                    </span>
                  </div>
                  <strong>{formatMoney(a.balance, a.currency)}</strong>
                </li>
              ))}
            </ul>
          )
        }
      </LoadState>
    </section>
  )
}

export function BudgetOverview({ budgets }) {
  return (
    <section className="card">
      <div className="card-heading">
        <h3>Budget progress</h3>
        <Link to="/budgets">Manage budgets →</Link>
      </div>
      <LoadState source={budgets}>
        {(data) =>
          data.budgets.length === 0 ? (
            <p className="field-hint">
              No budgets for this month. Set a category limit to keep spending
              on track.
            </p>
          ) : (
            <ul className="budget-preview">
              {data.budgets.map((b) => (
                <li key={b.category} className={`budget-${b.status}`}>
                  <div className="budget-preview-heading">
                    <strong>{categoryLabel(b.category)}</strong>
                    <span>{b.usage_percent}% used</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${categoryLabel(b.category)} budget used`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={barPercent(b.usage_percent)}
                    aria-valuetext={`${b.usage_percent}% used. ${statusText(b, data.thresholds)}`}
                    className="budget-bar"
                  >
                    <div
                      className="budget-bar-fill"
                      style={{ width: `${barPercent(b.usage_percent)}%` }}
                    />
                  </div>
                  <div className="budget-preview-meta">
                    <span>
                      {formatMoney(b.spent, b.currency)} of{' '}
                      {formatMoney(b.limit, b.currency)}
                    </span>
                    <span>
                      {b.remaining.startsWith('-')
                        ? `${formatMoney(b.remaining.slice(1), b.currency)} over`
                        : `${formatMoney(b.remaining, b.currency)} left`}
                    </span>
                  </div>
                  {b.status !== 'ok' && (
                    <p className="field-hint">
                      {statusText(b, data.thresholds)}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </LoadState>
    </section>
  )
}
