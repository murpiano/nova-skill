import { StrictMode, Component, type ReactNode } from 'react'
import { Report } from '@/pages/report/report'

class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed)
      return (
        <main className="error-state">
          <h1>Не удалось открыть отчёт</h1>
          <p>Обновите страницу, чтобы восстановить данные и расчёты.</p>
          <button onClick={() => window.location.reload()}>
            Обновить страницу
          </button>
        </main>
      )
    return this.props.children
  }
}

export function App() {
  return (
    <StrictMode>
      <ErrorBoundary>
        <Report />
      </ErrorBoundary>
    </StrictMode>
  )
}
