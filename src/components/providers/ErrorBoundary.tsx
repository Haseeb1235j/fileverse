'use client'

import { Component, ReactNode, ErrorInfo } from 'react'
import { Button } from '@/components/ui/button'

interface State { hasError: boolean; message?: string }

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(err: Error): State {
    return { hasError: true, message: err.message }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
     
    console.error('FileVerse error boundary:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="glass-card max-w-md w-full p-8 text-center">
            <div className="text-4xl mb-4">⚠️</div>
            <h1 className="text-2xl font-bold mb-2">Something went wrong</h1>
            <p className="text-muted-foreground mb-6">
              {this.state.message || 'An unexpected error occurred. Please try again.'}
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Button onClick={() => { this.setState({ hasError: false }); window.location.reload() }}>
                Try again
              </Button>
              <Button variant="outline" onClick={() => { window.location.hash = '#/' }}>
                Go home
              </Button>
              <Button variant="ghost" onClick={() => { window.location.hash = '#/setup-status' }}>
                Open setup status
              </Button>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
