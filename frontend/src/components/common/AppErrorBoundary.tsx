import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { Button } from '../ui/Button';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
  onResetHome?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('[AppErrorBoundary]', error, info.componentStack);
    }
  }

  private handleResetHome = () => {
    this.setState({ hasError: false });
    this.props.onResetHome?.();
  };

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="min-h-[60vh] flex items-center justify-center p-6 bg-[var(--mn-ink)]"
      >
        <div className="max-w-lg w-full border-2 border-[var(--mn-red)] bg-[var(--mn-ink-2)] p-6 sm:p-8 shadow-[6px_6px_0_var(--mn-ink)] space-y-4 text-center">
          <AlertTriangle
            size={36}
            className="mx-auto text-[var(--mn-yellow)]"
            aria-hidden="true"
          />
          <h2 className="font-display text-2xl sm:text-3xl text-[var(--mn-paper)] uppercase tracking-wide">
            ALGO SAIU DO RUMO NA PÁGINA
          </h2>
          <p className="font-body text-sm text-[var(--mn-mute)]">
            Ocorreu um erro inesperado ao exibir esta tela. Você pode tentar voltar ao início ou
            recarregar a página.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              type="button"
              variant="primary"
              onClick={this.handleResetHome}
              className="!text-xs"
            >
              <Home size={14} className="mr-1.5 inline" aria-hidden="true" />
              VOLTAR AO INÍCIO
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={this.handleReload}
              className="!text-xs"
            >
              <RotateCcw size={14} className="mr-1.5 inline" aria-hidden="true" />
              RECARREGAR PÁGINA
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
