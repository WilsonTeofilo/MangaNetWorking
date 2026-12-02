import { ImagePlus, Minus, Plus, Terminal } from 'lucide-react';
import {
  EditorBlock,
  newIllustrationBlock,
  newSeparatorBlock,
  newSystemBoxBlock,
  newTextBlock,
} from './novelEditorTypes';

interface NovelInlineInsertBarProps {
  index: number;
  addBlockAt: (index: number, block: EditorBlock) => void;
}

export function NovelInlineInsertBar({ index, addBlockAt }: NovelInlineInsertBarProps) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2 opacity-40 hover:opacity-100 transition-opacity py-1">
      <span className="font-pixel text-[12px] uppercase text-[var(--mn-mute)]">
        + INSERIR:
      </span>
      <button
        type="button"
        onClick={() => addBlockAt(index, newTextBlock())}
        className="px-2.5 py-1 border border-[var(--mn-line)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-paper)] hover:border-[var(--mn-yellow)]"
      >
        + PARÁGRAFO
      </button>
      <button
        type="button"
        onClick={() => addBlockAt(index, newIllustrationBlock())}
        className="px-2.5 py-1 border border-[var(--mn-line)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-paper)] hover:border-[var(--mn-yellow)]"
      >
        + ILUSTRAÇÃO
      </button>
      <button
        type="button"
        onClick={() => addBlockAt(index, newSystemBoxBlock())}
        className="px-2.5 py-1 border border-[var(--mn-line)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-yellow)] hover:border-[var(--mn-yellow)]"
      >
        + SISTEMA RPG
      </button>
      <button
        type="button"
        onClick={() => addBlockAt(index, newSeparatorBlock())}
        className="px-2.5 py-1 border border-[var(--mn-line)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-paper)] hover:border-[var(--mn-yellow)]"
      >
        + SEPARADOR
      </button>
    </div>
  );
}

interface NovelBottomInsertBarProps {
  lastIndex: number;
  addBlockAt: (index: number, block: EditorBlock) => void;
}

export function NovelBottomInsertBar({ lastIndex, addBlockAt }: NovelBottomInsertBarProps) {
  return (
    <div className="p-4 border-2 border-dashed border-[var(--mn-line)] bg-[var(--mn-ink-2)] flex flex-wrap items-center justify-center gap-3">
      <button
        type="button"
        onClick={() => addBlockAt(lastIndex, newTextBlock())}
        className="inline-flex items-center gap-1.5 px-3 py-2 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)] transition-all"
      >
        <Plus className="w-4 h-4" /> ADICIONAR PARÁGRAFO
      </button>
      <button
        type="button"
        onClick={() => addBlockAt(lastIndex, newIllustrationBlock())}
        className="inline-flex items-center gap-1.5 px-3 py-2 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)] transition-all"
      >
        <ImagePlus className="w-4 h-4" /> ADICIONAR ILUSTRAÇÃO
      </button>
      <button
        type="button"
        onClick={() => addBlockAt(lastIndex, newSystemBoxBlock())}
        className="inline-flex items-center gap-1.5 px-3 py-2 border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-yellow)] hover:bg-[var(--mn-yellow)] hover:text-black transition-all"
      >
        <Terminal className="w-4 h-4" /> + CAIXA DE SISTEMA RPG
      </button>
      <button
        type="button"
        onClick={() => addBlockAt(lastIndex, newSeparatorBlock())}
        className="inline-flex items-center gap-1.5 px-3 py-2 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)] transition-all"
      >
        <Minus className="w-4 h-4" /> SEPARADOR DE CENA
      </button>
    </div>
  );
}
