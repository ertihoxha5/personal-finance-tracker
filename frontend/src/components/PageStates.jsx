// Loading and error placeholders shared by the list screens (#18, #21, #27). `card` adds
// the card surface the Accounts and Budgets lists sit on; Transactions draws its own.
export function PageLoading({ label, card = false }) {
  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div
        className={`${card ? 'card ' : ''}skeleton skeleton-block short`}
        aria-hidden="true"
      />
    </div>
  )
}

// The retry button calls the reload from useLoad; the message is the API error's text.
export function PageError({ message, onRetry, card = false }) {
  return (
    <div
      className={`${card ? 'card ' : ''}state-message state-error`}
      role="alert"
    >
      <h3>Something went wrong</h3>
      <p>{message}</p>
      <button type="button" className="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  )
}
