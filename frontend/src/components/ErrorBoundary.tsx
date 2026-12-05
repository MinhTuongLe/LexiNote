import React from 'react';
import i18n from '../i18n';
import Button from './Button';
import Card from './Card';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Unhandled application error:', error, info);
  }

  handleReload = (): void => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="app-container loading-container">
          <Card className="empty-card" style={{ maxWidth: 460, textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: 12 }}>😿</div>
            <h2 style={{ marginBottom: 8 }}>
              {i18n.t('common.error_boundary_title', 'Something went wrong')}
            </h2>
            <p style={{ marginBottom: 20, color: 'var(--text-muted)' }}>
              {i18n.t(
                'common.error_boundary_desc',
                'An unexpected error occurred. Please reload the page to continue.',
              )}
            </p>
            <Button variant="primary" onClick={this.handleReload}>
              {i18n.t('common.reload_page', 'Reload page')}
            </Button>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
