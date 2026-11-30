import { useMemo } from 'react'
import AppDialog from '../AppDialog.jsx'
import MoneyInput from '../MoneyInput.jsx'
import TextField from '../TextField.jsx'
import SelectField from '../SelectField.jsx'
import PageAlert from '../PageAlert.jsx'
import useFormValidation from '../../hooks/useFormValidation.js'
import { positiveDecimal } from '../../lib/validation.js'
import { isoDate } from '../../lib/transactions.js'
import { parseMoneyInput } from '../../lib/money.js'

const RULES = { amount: positiveDecimal, date: isoDate, note: () => null }

export default function TransactionEditor({ transaction, onSave, onClose }) {
  const initialValues = useMemo(
    () => ({
      amount: transaction.amount,
      date: transaction.date,
      note: transaction.note,
      kind: transaction.kind,
    }),
    [transaction],
  )
  const form = useFormValidation({
    initialValues,
    rules: RULES,
    onSubmit: async (values) => {
      await onSave({
        kind: values.kind,
        amount: parseMoneyInput(values.amount).value,
        date: values.date,
        description: values.note,
      })
      onClose()
    },
  })
  return (
    <AppDialog
      title="Edit transaction"
      onClose={onClose}
      busy={form.submitting}
    >
      <form
        ref={form.formRef}
        className="account-form"
        noValidate
        onSubmit={form.handleSubmit}
      >
        <PageAlert alert={form.pageAlert} onDismiss={form.dismissAlert} />
        <fieldset disabled={form.submitting} className="editor-fields">
          <legend className="sr-only">Transaction details</legend>
          <div className="form-grid">
            <SelectField
              label="Type"
              name="kind"
              value={form.values.kind}
              options={[
                { value: 'income', label: 'Income' },
                { value: 'expense', label: 'Expense' },
              ]}
              onChange={(value) => form.setValue('kind', value)}
            />
            <MoneyInput
              label="Amount"
              name="amount"
              required
              defaultValue={transaction.amount}
              error={form.errors.amount}
              onChange={(_value, text) => form.setValue('amount', text)}
            />
            <div className="field">
              <label htmlFor="edit-transaction-date">Date</label>
              <input
                id="edit-transaction-date"
                name="date"
                type="date"
                value={form.values.date}
                aria-invalid={Boolean(form.errors.date)}
                aria-describedby={
                  form.errors.date ? 'edit-date-error' : undefined
                }
                onChange={(event) => form.setValue('date', event.target.value)}
              />
              {form.errors.date && (
                <p id="edit-date-error" className="field-error">
                  {form.errors.date}
                </p>
              )}
            </div>
            <TextField
              label="Note"
              name="note"
              value={form.values.note}
              maxLength={200}
              error={form.errors.note}
              onChange={(value) => form.setValue('note', value)}
            />
          </div>
        </fieldset>
        <p className="field-hint">
          Account and category stay unchanged. The transaction type determines
          its sign.
        </p>
        <div className="button-row">
          <button
            className="button button-secondary"
            type="button"
            onClick={onClose}
            disabled={form.submitting}
          >
            Cancel
          </button>
          <button className="button" disabled={form.submitting}>
            {form.submitting ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </AppDialog>
  )
}
