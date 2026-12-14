import { estimateReadingMinutes } from '../../reader/ProseInlineRenderer';
import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  Maximize2,
  Minimize2,
  Upload,
} from 'lucide-react';
import { CHAPTER_TYPE_LABEL, EditorBlock } from './novelEditorTypes';
import { NovelBlockItem } from './NovelBlockItem';
import { NovelInlineInsertBar, NovelBottomInsertBar } from './NovelQuickInsertBar';
import { NovelAuthorNoteField } from './NovelAuthorNoteField';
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
  const targetMin = isFrontispiece
    ? 0
    : chapterType === 'REGULAR'
      ? PROSE_EDITORIAL_POLICY.recommendedMinimum
      : minChars;
  const charPercent = Math.min(100, Math.round((totalChars / targetMax) * 100));
  const volumePercent = Math.min(
    100,
    Math.round((projectedVolumeIllustrations / Math.max(1, volumeMaxIllustrations)) * 100)
  );

  const editorContent = (
    <div className="space-y-6">
      {!zenMode && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-[var(--mn-mute)] tabular-nums">
            <strong className="text-[var(--mn-paper)]">{totalWords.toLocaleString('pt-BR')} palavras</strong>
            {totalWords > 0 && ' · ≈ ' + estimateReadingMinutes(totalWords) + ' min'}
          </p>
          <button type="button" onClick={() => setZenMode(true)}
            className="inline-flex items-center gap-2 px-3 min-h-10 border-2 border-[var(--mn-line)] font-display text-sm hover:border-[var(--mn-yellow)]">
            <Maximize2 size={16} /> MODO FOCO
          </button>
        </div>
      )}
      <details className="space-y-2" open={Boolean(structureErrors.length || totalChars > targetMax)}>
        <summary className="cursor-pointer text-sm text-[var(--mn-mute)]">
          {totalChars.toLocaleString('pt-BR')} caracteres · {illustrationCount} ilustrações · Ver limites
        </summary>
      {/* 1. Barra de Estatísticas da Política Editorial (Contador Duplo + Volume + Modo Foco) */}
      <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-body">
          {/* Contador Duplo: Palavras em destaque + Caracteres da política */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-pixel text-xs text-[var(--mn-mute)] uppercase">
                CARACTERES:
              </span>
              <span className="font-bold text-base text-[var(--mn-paper)] tabular-nums">
                {totalChars.toLocaleString('pt-BR')}
              </span>
              <span className="text-[var(--mn-mute)] tabular-nums">
                / {targetMax.toLocaleString('pt-BR')}
                {isFrontispiece
                  ? ' (mín. 0 · exige 1+ ilustração)'
                  : ` (mín. ${minChars.toLocaleString('pt-BR')} para ${CHAPTER_TYPE_LABEL[chapterType].toLowerCase()})`}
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
            <div className="flex items-center justify-between text-xs font-body text-[var(--mn-mute)]">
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
            {!editorial.valid && <p>Para publicar em público</p>}
            {!editorial.valid &&
              editorial.errors.map((err: string, idx: number) => (
                <p key={`ed-${idx}`} className="text-[var(--mn-mute)] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {err}
                </p>
              ))}
          </div>
        )}
      </div>

      </details>
      {/* 2. Nota Inicial do Autor (não conta na política editorial) */}
      <details className="space-y-2" open={Boolean(authorNoteTop)}>
        <summary className="text-sm text-[var(--mn-mute)] cursor-pointer">Nota inicial do autor (opcional)</summary>
      <NovelAuthorNoteField
        id="ln-author-note-top"
        label="NOTA DO AUTOR — INÍCIO (OPCIONAL)"
        value={authorNoteTop}
        onChange={(value) => {
          setAuthorNoteTop(value);
          markDirty();
        }}
        placeholder="Recado antes da leitura (ex: agradecimentos, aviso de gatilho, resumo do arco)..."
        helperText={
          <>
            As notas do autor aparecem em destaque separado no leitor e <strong>não contam</strong> na política de palavras/caracteres.
          </>
        }
      />
      </details>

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
            {index < blocks.length - 1 && <NovelInlineInsertBar index={index} addBlockAt={addBlockAt} />}
          </React.Fragment>
        ))}
      </div>

      {/* 5. Toolbar Final de Inserção */}
      <NovelBottomInsertBar lastIndex={blocks.length - 1} addBlockAt={addBlockAt} />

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
        className={`hidden md:block border-2 border-dashed p-3 transition-colors text-center font-body text-xs ${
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

      {/* 6. Nota Final do Autor (não conta na política editorial) */}
      <details className="space-y-2" open={Boolean(authorNoteBottom)}>
        <summary className="text-sm text-[var(--mn-mute)] cursor-pointer">Nota final do autor (opcional)</summary>
      <NovelAuthorNoteField
        id="ln-author-note-bottom"
        label="NOTA DO AUTOR — FINAL (OPCIONAL)"
        value={authorNoteBottom}
        onChange={(value) => {
          setAuthorNoteBottom(value);
          markDirty();
        }}
        placeholder="Recado após a leitura (ex: teaser do próximo capítulo, agradecimento aos leitores)..."
        helperText="Não entra na contagem de palavras ou caracteres da política editorial."
      />
      </details>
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
              <span className="font-pixel text-xs uppercase text-[var(--mn-yellow)] block">
                MODO FOCO · ESC PARA SAIR
              </span>
              <p className="font-display text-lg text-[var(--mn-paper)] uppercase truncate">
                {chapterTitle || 'Sem título'}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-body text-xs text-[var(--mn-mute)] tabular-nums hidden sm:inline">
                <strong className="text-[var(--mn-yellow)]">{totalWords.toLocaleString('pt-BR')}</strong>{' '}
                palavras · {totalChars.toLocaleString('pt-BR')} caracteres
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
