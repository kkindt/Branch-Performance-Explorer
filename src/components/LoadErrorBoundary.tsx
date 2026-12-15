import { Component, type ReactNode } from 'react'

interface Props {
  children: ReactNode
  onRetry(): void
}

interface State {
  error: Error | null
}

/** Catches a failed data load and offers a retry. Error boundaries still need a class. */
export class LoadErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  render() {
    if (this.state.error === null) return this.props.children
    return (
      <div className="load-error" role="alert">
        <h2>Couldn't load the report</h2>
        <p>{this.state.error.message} Check your connection, then try again.</p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            this.props.onRetry()
            this.setState({ error: null })
          }}
        >
          Try again
        </button>
      </div>
    )
  }
}
