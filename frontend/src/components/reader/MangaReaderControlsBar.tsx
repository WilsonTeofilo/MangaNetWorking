import { MangaFitMode, MangaReadingDirection, MangaSpreadMode } from './readerTypes';

interface MangaReaderControlsBarProps {
  direction: MangaReadingDirection;
  fitMode: MangaFitMode;
  spreadMode: MangaSpreadMode;
  onChangeDirection: (direction: MangaReadingDirection) => void;
  onChangeFitMode: (fitMode: MangaFitMode) => void;
  onChangeSpreadMode: (spreadMode: MangaSpreadMode) => void;
}

function btnClass(active: boolean, bordered = false): string {
  return `px-2 py-1 font-pixel text-[11px] uppercase transition-colors${
    bordered ? ' border-l border-[var(--mn-line)]' : ''
  } ${
    active
      ? 'bg-[var(--mn-yellow)] text-[var(--mn-ink)]'
      : 'bg-[var(--mn-ink)] text-[var(--mn-mute)] hover:text-[var(--mn-paper)]'
  }`;
}

export function MangaReaderControlsBar({
  direction,
  fitMode,
  spreadMode,
  onChangeDirection,
  onChangeFitMode,
  onChangeSpreadMode,
}: MangaReaderControlsBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 w-full mb-2 bg-[var(--mn-ink-2)] border border-[var(--mn-line)] px-3 py-1.5">
      <div className="flex items-center gap-2">
        <div
          className="flex items-center border border-[var(--mn-line)]"
          role="group"
          aria-label="Direção de leitura"
        >
          <button
            type="button"
            onClick={() => onChangeDirection('rtl')}
            aria-pressed={direction === 'rtl'}
            title="Direita para Esquerda (padrão mangá)"
            className={btnClass(direction === 'rtl')}
          >
            RTL
          </button>
          <button
            type="button"
            onClick={() => onChangeDirection('ltr')}
            aria-pressed={direction === 'ltr'}
            title="Esquerda para Direita"
            className={btnClass(direction === 'ltr', true)}
          >
            LTR
          </button>
        </div>

        <div
          className="hidden lg:inline-flex items-center border border-[var(--mn-line)]"
          role="group"
          aria-label="Layout de páginas"
        >
          <button
            type="button"
            onClick={() => onChangeSpreadMode('single')}
            aria-pressed={spreadMode === 'single'}
            title="Página única"
            className={btnClass(spreadMode === 'single')}
          >
            1 PÁG
          </button>
          <button
            type="button"
            onClick={() => onChangeSpreadMode('double')}
            aria-pressed={spreadMode === 'double'}
            title="Página dupla lado a lado"
            className={btnClass(spreadMode === 'double', true)}
          >
            2 PÁGS
          </button>
        </div>
      </div>

      <div
        className="flex items-center border border-[var(--mn-line)]"
        role="group"
        aria-label="Ajuste de tela"
      >
        <button
          type="button"
          onClick={() => onChangeFitMode('fit-height')}
          aria-pressed={fitMode === 'fit-height'}
          title="Ajustar à altura da tela"
          className={btnClass(fitMode === 'fit-height')}
        >
          ALTURA
        </button>
        <button
          type="button"
          onClick={() => onChangeFitMode('fit-width')}
          aria-pressed={fitMode === 'fit-width'}
          title="Ajustar à largura da tela"
          className={btnClass(fitMode === 'fit-width', true)}
        >
          LARGURA
        </button>
        <button
          type="button"
          onClick={() => onChangeFitMode('original')}
          aria-pressed={fitMode === 'original'}
          title="Tamanho original da imagem"
          className={btnClass(fitMode === 'original', true)}
        >
          ORIGINAL
        </button>
      </div>
    </div>
  );
}
