import { Component } from 'react'

/**
 * Catches unhandled React rendering errors and displays a friendly fallback
 * instead of a blank white screen.
 */
class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary]', error, errorInfo)
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null })
  }

  handleReload = () => {
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          minHeight: '100vh', padding: '2rem', fontFamily: 'system-ui, sans-serif',
          background: '#1a1a2e', color: '#e0e0e0',
        }}>
          <div style={{
            background: '#16213e', borderRadius: '12px', padding: '2.5rem',
            maxWidth: '480px', width: '100%', textAlign: 'center',
            boxShadow: '0 4px 24px rgba(0,0,0,0.3)',
          }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⚠️</div>
            <h2 style={{ margin: '0 0 0.75rem', fontSize: '1.25rem', color: '#fff' }}>
              Something went wrong
            </h2>
            <p style={{ margin: '0 0 1.5rem', fontSize: '0.9rem', color: '#aaa', lineHeight: 1.5 }}>
              An unexpected error occurred. You can try again or reload the page.
            </p>
            {this.state.error && (
              <pre style={{ margin: '0 0 1.5rem', fontSize: '0.72rem', color: '#ef4444', background: 'rgba(239,68,68,0.08)', padding: '0.75rem', borderRadius: '8px', textAlign: 'left', whiteSpace: 'pre-wrap', wordBreak: 'break-word', maxHeight: '200px', overflow: 'auto' }}>
                {this.state.error.message}{'\n'}{this.state.error.stack?.split('\n').slice(0, 6).join('\n')}
              </pre>
            )}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
              <button onClick={this.handleRetry} style={{
                padding: '0.6rem 1.5rem', borderRadius: '8px', border: 'none', cursor: 'pointer',
                background: '#0f3460', color: '#fff', fontSize: '0.9rem', fontWeight: 600,
              }}>
                Try Again
              </button>
              <button onClick={this.handleReload} style={{
                padding: '0.6rem 1.5rem', borderRadius: '8px', border: '1px solid #333', cursor: 'pointer',
                background: 'transparent', color: '#ccc', fontSize: '0.9rem', fontWeight: 600,
              }}>
                Reload Page
              </button>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
