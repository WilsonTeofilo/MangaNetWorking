import { AlertTriangle, ChevronLeft, ChevronRight, Save } from 'lucide-react';
import { Button } from '../../ui/Button';

interface NovelWizardFooterProps {
  currentStep: number;
  maxStep: number;
  savedAt: Date | null;
  autosaveError?: string | null;
  onGoToStep: (step: number) => void;
  onCancel?: () => void;
}

export function NovelWizardFooter({
  currentStep,
  maxStep,
  savedAt,
  autosaveError,
  onGoToStep,
  onCancel,
}: NovelWizardFooterProps) {
  return (
    <div className="border-t-2 border-[var(--mn-line)] pt-4 flex flex-wrap gap-y-2 items-center justify-between">
      <div>
        {currentStep > 1 ? (
          <Button
            variant="ghost"
            onClick={() => onGoToStep(currentStep - 1)}
            className="inline-flex flex-wrap gap-y-2 items-center gap-1.5"
          >
            <ChevronLeft className="w-4 h-4" /> VOLTAR
          </Button>
        ) : (
          onCancel && (
            <Button variant="ghost" onClick={onCancel}>
              CANCELAR
            </Button>
          )
        )}
      </div>

      <div className="flex flex-wrap gap-y-2 items-center gap-3">
        {autosaveError ? (
          <span
            role="alert"
            className="text-xs font-body text-[var(--mn-red)] flex flex-wrap gap-y-2 items-center gap-1 max-w-[22rem]"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {autosaveError}
          </span>
        ) : (
          savedAt && (
            <span className="text-xs font-body tabular-nums text-[var(--mn-mute)] flex flex-wrap gap-y-2 items-center gap-1">
              <Save className="w-3.5 h-3.5" /> Salvo neste dispositivo às {savedAt.toLocaleTimeString('pt-BR')}
            </span>
          )
        )}

        {currentStep < 4 && (
          <Button
            variant="primary"
            disabled={currentStep >= maxStep}
            onClick={() => onGoToStep(currentStep + 1)}
            className="inline-flex flex-wrap gap-y-2 items-center gap-1.5 !px-3"
          >
            {currentStep === 1 ? 'ESCREVER' : 'AVANÇAR'} <ChevronRight className="w-4 h-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
