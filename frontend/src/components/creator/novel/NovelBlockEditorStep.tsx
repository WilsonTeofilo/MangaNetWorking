import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  ImagePlus,
  Maximize2,
  MessageSquare,
  Minimize2,
  Minus,
  Plus,
  Terminal,
  Upload,
} from 'lucide-react';
import {
  EditorBlock,
  newIllustrationBlock,
  newSeparatorBlock,
  newSystemBoxBlock,
  newTextBlock,
} from './novelEditorTypes';
import { NovelBlockItem } from './NovelBlockItem';
import {
  ChapterType,
  PROSE_EDITORIAL_POLICY,
  ValidationResult,
} from '../../../utils/proseEditorialPolicy';
import { VolumeSummaryDto } from '../../../api/workApi';

interface NovelBlockEditorStepProps {
  chapterTitle: string;
  chapterType: ChapterType;
  blocks: EditorBlock[];
  totalChars: number;
  totalWords: number;
  illustrationCount: number;
  selectedVolume: VolumeSummaryDto | null;
  projectedVolumeIllustrations: number;
  volumeMaxIllustrations: number;
  volumeQuotaExceeded: boolean;
  authorNoteTop: string;
  setAuthorNoteTop: (value: string) => void;
  authorNoteBottom: string;
  setAuthorNoteBottom: (value: string) => void;
  zenMode: boolean;
  setZenMode: (active: boolean) => void;
  editorial: ValidationResult;
  structureErrors: string[];
  fileDropActive: boolean;
  setFileDropActive: (active: boolean) => void;
  dragIndex: number | null;
  setDragIndex: (idx: number | null) => void;
  overIndex: number | null;
  setOverIndex: (idx: number | null) => void;
  textareaRefs: React.MutableRefObject<Record<string, HTMLTextAreaElement | null>>;
  blockInputRefs: React.MutableRefObject<Record<string, HTMLInputElement | null>>;
  updateBlock: (key: string, updater: (b: EditorBlock) => EditorBlock) => void;
  addBlockAt: (index: number, block: EditorBlock) => void;
  removeBlock: (key: string) => void;
  moveBlock: (from: number, to: number) => void;
  handleIllustrationUpload: (file: File, targetKey?: string, insertIndex?: number) => void;
  markDirty: () => void;
}

export function NovelBlockEditorStep({
  chapterTitle,
  chapterType,
  blocks,
  totalChars,
  totalWords,
  illustrationCount,
  selectedVolume,
  projectedVolumeIllustrations,
  volumeMaxIllustrations,
  volumeQuotaExceeded,
  authorNoteTop,
  setAuthorNoteTop,
  authorNoteBottom,
  setAuthorNoteBottom,
  zenMode,
  setZenMode,
  editorial,
  structureErrors,
  fileDropActive,
  setFileDropActive,
  dragIndex,
  setDragIndex,
  overIndex,
  setOverIndex,
  textareaRefs,
  blockInputRefs,
  updateBlock,
  addBlockAt,
  removeBlock,
  moveBlock,
  handleIllustrationUpload,
  markDirty,
}: NovelBlockEditorStepProps) {
  const isFrontispiece = chapterType === 'FRONTISPIECE';
  const minChars = isFrontispiece
    ? 0
    : chapterType === 'REGULAR'
      ? PROSE_EDITORIAL_POLICY.minimum
      : PROSE_EDITORIAL_POLICY.specialMinimum;
  const targetMax = PROSE_EDITORIAL_POLICY.maximum;
  const targetMin = isFrontispiece ? 0 : PROSE_EDITORIAL_POLICY.recommendedMinimum;
  const charPercent = Math.min(100, Math.round((totalChars / targetMax) * 100));
  const volumePercent = Math.min(
    100,
    Math.round((projectedVolumeIllustrations / Math.max(1, volumeMaxIllustrations)) * 100)
  );

  const editorContent = (
    <div className="space-y-6">
      {/* 1. Barra de Estatísticas da Política Editorial (Contador Duplo + Volume + Modo Foco) */}
      <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-body">
          {/* Contador Duplo: Palavras em destaque + Caracteres da política */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-baseline gap-2 border-r border-[var(--mn-line)] pr-4">
              <span className="font-pixel text-[11px] text-[var(--mn-mute)] uppercase">
                PALAVRAS:
              </span>
              <span className="font-display text-2xl text-[var(--mn-yellow)] tabular-nums leading-none">
                {totalWords.toLocaleString('pt-BR')}
              </span>
            </div>

            <div className="flex items-baseline gap-2">
              <span className="font-pixel text-[11px] text-[var(--mn-mute)] uppercase">
                CARACTERES:
              </span>
              <span className="font-bold text-base text-[var(--mn-paper)] tabular-nums">
                {totalChars.toLocaleString('pt-BR')}
              </span>
              <span className="text-[var(--mn-mute)] tabular-nums">
                / {targetMax.toLocaleString('pt-BR')}
                {isFrontispiece
                  ? ' (mín. 0 · exige 1+ ilustração)'
                  : ` (mín. ${minChars.toLocaleString('pt-BR')})`}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className={
                illustrationCount > PROSE_EDITORIAL_POLICY.maxIllustrationsPerChapter
                  ? 'text-[var(--mn-red)] font-bold'
                  : 'text-[var(--mn-mute)]'
              }
            >
              ILUSTRAÇÕES (CAP.):{' '}
              <strong className="text-[var(--mn-paper)] tabular-nums">{illustrationCount}</strong> /{' '}
              {PROSE_EDITORIAL_POLICY.maxIllustrationsPerChapter}
            </span>

            {selectedVolume && (
              <span
                className={`px-2 py-0.5 border font-body text-xs tabular-nums inline-flex items-center gap-1.5 ${
                  volumeQuotaExceeded
                    ? 'border-[var(--mn-red)] bg-[var(--mn-red)]/15 text-[var(--mn-red)] font-bold'
                    : 'border-[var(--mn-line)] bg-[var(--mn-ink-2)] text-[var(--mn-paper)]'
                }`}
                title={`Volume #${selectedVolume.volumeNumber}: ${selectedVolume.title}`}
              >
                <BookOpen className="w-3.5 h-3.5 text-[var(--mn-yellow)]" />
                VOL. #{selectedVolume.volumeNumber}:{' '}
                <strong>
                  {projectedVolumeIllustrations} / {volumeMaxIllustrations}
                </strong>
              </span>
            )}

            <span className="text-[var(--mn-mute)]">
              BLOCOS: <strong className="text-[var(--mn-paper)] tabular-nums">{blocks.length}</strong>
            </span>

            <button
              type="button"
              onClick={() => setZenMode(!zenMode)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 border-2 font-display text-xs uppercase tracking-wider transition-all ${
                zenMode
                  ? 'border-[var(--mn-yellow)] bg-[var(--mn-yellow)] text-black font-bold shadow-[2px_2px_0_var(--mn-paper)]'
                  : 'border-[var(--mn-line)] bg-[var(--mn-ink-2)] text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)]'
              }`}
            >
              {zenMode ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" /> SAIR DO MODO FOCO
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" /> MODO FOCO
                </>
              )}
            </button>
          </div>
        </div>

        {/* Barra de Progresso Visual de Caracteres */}
        <div className="h-2 w-full bg-[var(--mn-ink-2)] border border-[var(--mn-line)] overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              isFrontispiece
                ? illustrationCount >= 1 && totalChars <= targetMax
                  ? 'bg-[var(--mn-ok)]'
                  : 'bg-[var(--mn-red)]'
                : totalChars < minChars
                  ? 'bg-[var(--mn-red)]'
                  : totalChars < targetMin
                    ? 'bg-[var(--mn-yellow)]/70'
                    : totalChars <= targetMax
                      ? 'bg-[var(--mn-yellow)]'
                      : 'bg-[var(--mn-red)]'
            }`}
            style={{ width: `${isFrontispiece && illustrationCount >= 1 && charPercent === 0 ? 100 : charPercent}%` }}
          />
        </div>

        {/* Medidor visual do Volume quando selecionado */}
        {selectedVolume && (
          <div className="space-y-1 pt-1">
            <div className="flex items-center justify-between text-[11px] font-body text-[var(--mn-mute)]">
              <span>
                Cota de ilustrações do <strong className="text-[var(--mn-paper)]">Volume #{selectedVolume.volumeNumber} — {selectedVolume.title}</strong>
              </span>
              <span className={`tabular-nums font-semibold ${volumeQuotaExceeded ? 'text-[var(--mn-red)]' : 'text-[var(--mn-paper)]'}`}>
                {projectedVolumeIllustrations} / {volumeMaxIllustrations} ilustrações
              </span>
            </div>
            <div className="h-1.5 w-full bg-[var(--mn-ink-2)] border border-[var(--mn-line)] overflow-hidden">
              <div
                className={`h-full transition-all ${
                  volumeQuotaExceeded
                    ? 'bg-[var(--mn-red)]'
                    : projectedVolumeIllustrations >= volumeMaxIllustrations - 2
                      ? 'bg-[var(--mn-yellow)]'
                      : 'bg-[var(--mn-ok)]'
                }`}
                style={{ width: `${volumePercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Avisos Inline */}
        {(structureErrors.length > 0 || !editorial.valid) && (
          <div className="pt-1 text-xs font-body space-y-1">
            {structureErrors.map((err: string, idx: number) => (
              <p key={`se-${idx}`} className="text-[var(--mn-red)] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {err}
              </p>
            ))}
            {!editorial.valid &&
              editorial.errors.map((err: string, idx: number) => (
                <p key={`ed-${idx}`} className="text-[var(--mn-red)] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {err}
                </p>
              ))}
          </div>
        )}
      </div>

      {/* 2. Nota Inicial do Autor (não conta na política editorial) */}
      <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="ln-author-note-top"
            className="inline-flex items-center gap-1.5 font-pixel text-[11px] uppercase text-[var(--mn-paper)]"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[var(--mn-yellow)]" />
            NOTA DO AUTOR — INÍCIO (OPCIONAL)
          </label>
          <span className="font-body text-xs text-[var(--mn-mute)] tabular-nums">
            {Array.from(authorNoteTop).length} / {PROSE_EDITORIAL_POLICY.authorNoteMax.toLocaleString('pt-BR')}
          </span>
        </div>
        <textarea
          id="ln-author-note-top"
          maxLength={PROSE_EDITORIAL_POLICY.authorNoteMax}
          rows={2}
          value={authorNoteTop}
          onChange={(e) => {
            setAuthorNoteTop(e.target.value);
            markDirty();
          }}
          placeholder="Recado antes da leitura (ex: agradecimentos, aviso de gatilho, resumo do arco)..."
          className="w-full bg-[var(--mn-ink)] border-2 border-[var(--mn-line)] px-3 py-2 font-body text-sm text-[var(--mn-paper)] placeholder:text-[var(--mn-mute)] focus:outline-none focus:border-[var(--mn-yellow)] resize-y"
        />
        <p className="text-[11px] font-body text-[var(--mn-mute)]">
          As notas do autor aparecem em destaque separado no leitor e <strong>não contam</strong> na política de palavras/caracteres.
        </p>
      </div>

      {/* 3. Área Dropzone para arquivos soltos diretamente no documento */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setFileDropActive(true);
        }}
        onDragLeave={() => setFileDropActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setFileDropActive(false);
          const file = e.dataTransfer.files?.[0];
          if (
            file &&
            (file.type === 'image/jpeg' || file.type === 'image/png' || file.type === 'image/webp')
          ) {
            handleIllustrationUpload(file);
          }
        }}
        className={`border-2 border-dashed p-3 transition-colors text-center font-body text-xs ${
          fileDropActive
            ? 'border-[var(--mn-yellow)] bg-[var(--mn-yellow)]/10 text-[var(--mn-yellow)]'
            : 'border-[var(--mn-line)] text-[var(--mn-mute)]'
        }`}
      >
        <Upload className="w-4 h-4 mx-auto mb-1 opacity-70" />
        <span>
          Arraste uma imagem (JPEG, PNG ou WebP) para este documento para inserir como ilustração
        </span>
      </div>

      {/* 4. Lista de Blocos Ordenados */}
      <div className="space-y-4">
        {blocks.map((block, index) => (
          <React.Fragment key={block.key}>
            <NovelBlockItem
              block={block}
              index={index}
              totalBlocks={blocks.length}
              dragIndex={dragIndex}
              overIndex={overIndex}
              textareaRef={(el) => (textareaRefs.current[block.key] = el)}
              fileInputRef={(el) => (blockInputRefs.current[block.key] = el)}
              onClickFileInput={() => blockInputRefs.current[block.key]?.click()}
              onUpdate={(updater) => updateBlock(block.key, updater)}
              onMoveUp={() => moveBlock(index, index - 1)}
              onMoveDown={() => moveBlock(index, index + 1)}
              onRemove={() => removeBlock(block.key)}
              onDragStart={(e) => {
                setDragIndex(index);
                e.dataTransfer.setData('text/plain', String(index));
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setOverIndex(index);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const fromStr = e.dataTransfer.getData('text/plain');
                if (fromStr) {
                  const from = parseInt(fromStr, 10);
                  if (!isNaN(from)) moveBlock(from, index);
                }
                setDragIndex(null);
                setOverIndex(null);
              }}
              onDragEnd={() => {
                setDragIndex(null);
                setOverIndex(null);
              }}
              onUploadIllustration={(file) => handleIllustrationUpload(file, block.key)}
            />

            {/* Inserção Rápida entre blocos */}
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
          </React.Fragment>
        ))}
      </div>

      {/* 5. Toolbar Final de Inserção */}
      <div className="p-4 border-2 border-dashed border-[var(--mn-line)] bg-[var(--mn-ink-2)] flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => addBlockAt(blocks.length - 1, newTextBlock())}
          className="inline-flex items-center gap-1.5 px-3 py-2 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)] transition-all"
        >
          <Plus className="w-4 h-4" /> ADICIONAR PARÁGRAFO
        </button>
        <button
          type="button"
          onClick={() => addBlockAt(blocks.length - 1, newIllustrationBlock())}
          className="inline-flex items-center gap-1.5 px-3 py-2 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)] transition-all"
        >
          <ImagePlus className="w-4 h-4" /> ADICIONAR ILUSTRAÇÃO
        </button>
        <button
          type="button"
          onClick={() => addBlockAt(blocks.length - 1, newSystemBoxBlock())}
          className="inline-flex items-center gap-1.5 px-3 py-2 border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-yellow)] hover:bg-[var(--mn-yellow)] hover:text-black transition-all"
        >
          <Terminal className="w-4 h-4" /> + CAIXA DE SISTEMA RPG
        </button>
        <button
          type="button"
          onClick={() => addBlockAt(blocks.length - 1, newSeparatorBlock())}
          className="inline-flex items-center gap-1.5 px-3 py-2 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] font-display text-xs uppercase tracking-wider text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)] transition-all"
        >
          <Minus className="w-4 h-4" /> SEPARADOR DE CENA
        </button>
      </div>

      {/* 6. Nota Final do Autor (não conta na política editorial) */}
      <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="ln-author-note-bottom"
            className="inline-flex items-center gap-1.5 font-pixel text-[11px] uppercase text-[var(--mn-paper)]"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[var(--mn-yellow)]" />
            NOTA DO AUTOR — FINAL (OPCIONAL)
          </label>
          <span className="font-body text-xs text-[var(--mn-mute)] tabular-nums">
            {Array.from(authorNoteBottom).length} / {PROSE_EDITORIAL_POLICY.authorNoteMax.toLocaleString('pt-BR')}
          </span>
        </div>
        <textarea
          id="ln-author-note-bottom"
          maxLength={PROSE_EDITORIAL_POLICY.authorNoteMax}
          rows={2}
          value={authorNoteBottom}
          onChange={(e) => {
            setAuthorNoteBottom(e.target.value);
            markDirty();
          }}
          placeholder="Recado após a leitura (ex: teaser do próximo capítulo, agradecimento aos apoiadores)..."
          className="w-full bg-[var(--mn-ink)] border-2 border-[var(--mn-line)] px-3 py-2 font-body text-sm text-[var(--mn-paper)] placeholder:text-[var(--mn-mute)] focus:outline-none focus:border-[var(--mn-yellow)] resize-y"
        />
        <p className="text-[11px] font-body text-[var(--mn-mute)]">
          Não entra na contagem de palavras ou caracteres da política editorial.
        </p>
      </div>
    </div>
  );

  if (zenMode) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Modo Foco do editor de Light Novel"
        className="fixed inset-0 z-50 bg-[var(--mn-ink)] overflow-y-auto"
      >
        <div className="sticky top-0 z-10 border-b-2 border-[var(--mn-yellow)] bg-[var(--mn-ink-2)] px-4 sm:px-8 py-3">
          <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="font-pixel text-[11px] uppercase text-[var(--mn-yellow)] block">
                MODO FOCO · ESC PARA SAIR
              </span>
              <p className="font-display text-lg text-[var(--mn-paper)] uppercase truncate">
                {chapterTitle || 'Sem título'}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-body text-xs text-[var(--mn-mute)] tabular-nums hidden sm:inline">
                <strong className="text-[var(--mn-yellow)]">{totalWords.toLocaleString('pt-BR')}</strong>{' '}
                palavras · {totalChars.toLocaleString('pt-BR')} chars
              </span>
              <button
                type="button"
                onClick={() => setZenMode(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 border-2 border-[var(--mn-ink)] bg-[var(--mn-yellow)] text-black font-display text-xs uppercase tracking-wider shadow-[3px_3px_0_var(--mn-paper)] hover:bg-[var(--mn-yellow-press)]"
              >
                <Minimize2 className="w-4 h-4" /> SAIR DO MODO FOCO
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 sm:px-8 py-8">{editorContent}</div>
      </div>
    );
  }

  return editorContent;
}
