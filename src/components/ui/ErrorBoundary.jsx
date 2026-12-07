import { Component } from 'react'
import Button from './Button'
import { tr } from '../../i18n/translate'

/** Last line of defence: an unexpected error shows a clear, translated message instead of a blank page. */
export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  componentDidCatch(error) { console.error('Unexpected error:', error) } // eslint-disable-line no-console

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="text-xl">{tr('Something went wrong')}</h1>
        <p className="text-sm text-muted">{tr('The page could not be shown. Your saved data is safe. Reload the page, or go back to the home page.')}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button onClick={() => window.location.reload()}>{tr('Reload page')}</Button>
          <Button variant="outline" onClick={() => window.location.assign('/')}>{tr('Back to home')}</Button>
        </div>
      </main>
    )
  }
}
