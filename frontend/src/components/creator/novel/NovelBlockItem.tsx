import React, { useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Image as ImageIcon,
  Loader2,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  EditorBlock,
  IllustrationEditorBlock,
  SEPARATOR_LABEL,
  SeparatorEditorBlock,
  SystemBoxEditorBlock,
  TextEditorBlock,
} from './novelEditorTypes';
import {
  PROSE_EDITORIAL_POLICY,
  countVisibleProseCharacters,
  countVisibleProseWords,
} from '../../../utils/proseEditorialPolicy';
import { SafeFormatToolbar, applyInlineFormatting } from './NovelInlineToolbar';

interface NovelBlockItemProps {
  block: EditorBlock;
  index: number;
  totalBlocks: number;
  dragIndex: number | null;
  overIndex: number | null;
  textareaRef: (el: HTMLTextAreaElement | null) => void;
  fileInputRef: (el: HTMLInputElement | null) => void;
  /** Abre o seletor de arquivo nativo do bloco de ilustração. */
  onClickFileInput: () => void;
  onUpdate: (updater: (b: EditorBlock) => EditorBlock) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onUploadIllustration: (file: File) => void;
}

export function NovelBlockItem({
  block,
  index,
  totalBlocks,
  dragIndex,
  overIndex,
  textareaRef,
  fileInputRef,
  onClickFileInput,
  onUpdate,
  onMoveUp,
  onMoveDown,
  onRemove,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onUploadIllustration,
}: NovelBlockItemProps) {
  const isDragging = dragIndex === index;
  const isOver = overIndex === index;
  const localTextRef = useRef<HTMLTextAreaElement | null>(null);
  const localSystemTextRef = useRef<HTMLTextAreaElement | null>(null);

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`group relative border-2 transition-all ${
        isDragging
          ? 'opacity-30 border-[var(--mn-yellow)]'
          : isOver
            ? 'border-[var(--mn-yellow)] bg-[var(--mn-ink-2)] scale-[1.01]'
            : block.type === 'system_box'
              ? 'border-[var(--mn-yellow)] bg-[var(--mn-ink)]'
              : 'border-[var(--mn-line)] bg-[var(--mn-ink)] hover:border-[var(--mn-paper)]'
      }`}
    >
      {/* Cabeçalho do Bloco */}
      <div className="flex flex-wrap items-center justify-between px-3 py-1.5 border-b border-[var(--mn-line)] bg-[var(--mn-ink-2)] text-xs font-body text-[var(--mn-mute)] select-none">
        <div className="flex flex-wrap items-center gap-2 cursor-grab active:cursor-grabbing">
          <span className="font-bold text-[var(--mn-paper)] tabular-nums">#{index + 1}</span>
          <span
            className={`font-body font-semibold text-xs uppercase inline-flex items-center gap-1.5 ${
              block.type === 'system_box' ? 'text-[var(--mn-yellow)]' : ''
            }`}
          >
            {block.type === 'text' && 'PARÁGRAFO'}
            {block.type === 'illustration' && 'ILUSTRAÇÃO'}
            {block.type === 'separator' && 'SEPARADOR DE CENA'}
            {block.type === 'system_box' && (
              <>
                <Terminal className="w-3.5 h-3.5" />
                CAIXA DE SISTEMA RPG
              </>
            )}
          </span>
          {block.type === 'text' && (
            <span className="text-xs text-[var(--mn-mute)] tabular-nums">
              ({countVisibleProseWords(block.text)} palavras ·{' '}
              {countVisibleProseCharacters(block.text)} caracteres)
            </span>
          )}
          {block.type === 'system_box' && (
            <span className="text-xs text-[var(--mn-mute)] tabular-nums">
              ({countVisibleProseCharacters(block.text)} /{' '}
              {PROSE_EDITORIAL_POLICY.systemBoxTextMax.toLocaleString('pt-BR')} caracteres)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={index === 0}
            title="Mover para cima"
            className="p-2.5 hover:text-[var(--mn-yellow)] disabled:opacity-20"
          >
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={index === totalBlocks - 1}
            title="Mover para baixo"
            className="p-2.5 hover:text-[var(--mn-yellow)] disabled:opacity-20"
          >
            <ArrowDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRemove}
            title="Remover bloco"
            className="p-2.5 hover:text-[var(--mn-red)] text-[var(--mn-mute)]"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Conteúdo do Bloco */}
      <div className="p-3">
        {block.type === 'text' && (
          <div>
            <SafeFormatToolbar
              onApply={(prefix, suffix, placeholder) =>
                applyInlineFormatting(
                  localTextRef.current,
                  block.text,
                  prefix,
                  suffix,
                  placeholder,
                  (nextText) =>
                    onUpdate((b) => ({ ...(b as TextEditorBlock), text: nextText }))
                )
              }
            />
            <textarea
              ref={(el) => {
                localTextRef.current = el;
                textareaRef(el);
              }}
              value={block.text}
              onChange={(e) =>
                onUpdate((b) => ({ ...(b as TextEditorBlock), text: e.target.value }))
              }
              aria-label={'Texto do bloco ' + (index + 1)}
              placeholder="Digite os parágrafos da sua cena aqui..."
              rows={Math.max(4, Math.min(20, Math.ceil(block.text.length / 70)))}
              className="w-full bg-transparent font-body text-base text-[var(--mn-paper)] placeholder:text-[var(--mn-mute)] focus-visible:outline-2 focus-visible:outline-[var(--mn-yellow)] resize-y leading-relaxed"
            />
          </div>
        )}

        {block.type === 'system_box' && (
          <div className="space-y-3 bg-[var(--mn-ink-2)] border border-[var(--mn-line)] p-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-pixel text-[11px] uppercase text-[var(--mn-yellow)]">
                  TÍTULO DA CAIXA DE SISTEMA
                </label>
                <span className="font-body text-xs text-[var(--mn-mute)] tabular-nums">
                  {Array.from(block.title).length} / {PROSE_EDITORIAL_POLICY.systemBoxTitleMax}
                </span>
              </div>
              <input
                type="text"
                maxLength={PROSE_EDITORIAL_POLICY.systemBoxTitleMax}
                value={block.title}
                onChange={(e) =>
                  onUpdate((b) => ({
                    ...(b as SystemBoxEditorBlock),
                    title: e.target.value,
                  }))
                }
                placeholder="Ex: [SISTEMA] HABILIDADE DESBLOQUEADA: CORTE DE NANQUIM"
                className="w-full bg-[var(--mn-ink)] border-2 border-[var(--mn-line)] px-3 py-2 font-pixel text-xs text-[var(--mn-yellow)] placeholder:text-[var(--mn-mute)] focus:outline-none focus:border-[var(--mn-yellow)]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">
                  MENSAGEM / STATUS (CONTA NA POLÍTICA EDITORIAL)
                </label>
                <span className="font-body text-xs text-[var(--mn-mute)] tabular-nums">
                  {countVisibleProseCharacters(block.text).toLocaleString('pt-BR')} /{' '}
                  {PROSE_EDITORIAL_POLICY.systemBoxTextMax.toLocaleString('pt-BR')}
                </span>
              </div>
              <SafeFormatToolbar
                onApply={(prefix, suffix, placeholder) =>
                  applyInlineFormatting(
                    localSystemTextRef.current,
                    block.text,
                    prefix,
                    suffix,
                    placeholder,
                    (nextText) =>
                      onUpdate((b) => ({
                        ...(b as SystemBoxEditorBlock),
                        text: nextText,
                      }))
                  )
                }
              />
              <textarea
                ref={localSystemTextRef}
                maxLength={PROSE_EDITORIAL_POLICY.systemBoxTextMax}
                value={block.text}
                onChange={(e) =>
                  onUpdate((b) => ({
                    ...(b as SystemBoxEditorBlock),
                    text: e.target.value,
                  }))
                }
                placeholder="Ex: Nível: 12 · Força +15 · Custo de Mana: 40 MP"
                rows={4}
                className="w-full bg-[var(--mn-ink)] border-2 border-[var(--mn-line)] px-3 py-2 font-body text-sm text-[var(--mn-paper)] placeholder:text-[var(--mn-mute)] focus:outline-none focus:border-[var(--mn-yellow)] resize-y leading-relaxed"
              />
            </div>
          </div>
        )}

        {block.type === 'illustration' && (
          <div className="space-y-3">
            {block.uploading ? (
              <div className="h-44 border-2 border-dashed border-[var(--mn-yellow)] flex flex-col items-center justify-center gap-2 text-[var(--mn-yellow)] font-body text-xs">
                <Loader2 className="w-6 h-6 animate-spin" />
                <span>Enviando sua ilustração...</span>
              </div>
            ) : block.previewUrl ? (
              <>
              <div className="border-2 border-dashed border-[var(--mn-line)] bg-[var(--mn-ink)] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-pixel text-[10px] uppercase tracking-wider text-[var(--mn-mute)]">
                    Prévia de como o leitor verá
                  </span>
                  <button
                    type="button"
                    onClick={onClickFileInput}
                    className="inline-flex items-center gap-1 border border-[var(--mn-line)] px-2 py-1 font-body text-[11px] text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)]"
                    title="Trocar arquivo"
                  >
                    <Upload className="w-3 h-3" /> Trocar
                  </button>
                </div>
                <div className="mx-auto w-full max-w-sm border border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-2">
                  <img
                    src={block.previewUrl}
                    alt={block.altText || 'Ilustração'}
                    style={{ width: `${block.width}%` }}
                    className="mx-auto block h-auto max-h-56 object-contain"
                  />
                </div>
                <p className="text-center font-body text-[11px] text-[var(--mn-mute)]">
                  Ocupa <strong className="text-[var(--mn-paper)]">{block.width}%</strong> da coluna de
                  leitura.
                </p>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-body text-[var(--mn-mute)]">
                  LEGENDA / DESCRIÇÃO DE ACESSIBILIDADE (ALT TEXT)
                </label>
                <input
                  type="text"
                  value={block.altText}
                  onChange={(e) =>
                    onUpdate((b) => ({
                      ...(b as IllustrationEditorBlock),
                      altText: e.target.value,
                    }))
                  }
                  placeholder="Ex: Yukio encarando a lâmina de Kiraya no pátio"
                  className="w-full bg-[var(--mn-ink-2)] border border-[var(--mn-line)] px-2.5 py-1.5 text-xs text-[var(--mn-paper)] focus:outline-none focus:border-[var(--mn-yellow)]"
                />
                <div className="flex flex-wrap items-center gap-2 text-xs font-body text-[var(--mn-mute)] pt-1">
                  <span>Largura no leitor:</span>
                  {[
                    { value: 100, label: '100% (cheia)' },
                    { value: 75, label: '75%' },
                    { value: 50, label: '50% (compacta)' },
                  ].map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={block.width === option.value}
                      onClick={() =>
                        onUpdate((b) => ({
                          ...(b as IllustrationEditorBlock),
                          width: option.value,
                        }))
                      }
                      className={`px-2 py-0.5 border font-body tabular-nums text-xs ${
                        block.width === option.value
                          ? 'border-[var(--mn-yellow)] text-[var(--mn-yellow)] font-bold'
                          : 'border-[var(--mn-line)] hover:border-[var(--mn-paper)]'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              </>
            ) : (
              <div
                onClick={onClickFileInput}
                className="h-32 border-2 border-dashed border-[var(--mn-line)] hover:border-[var(--mn-yellow)] flex flex-col items-center justify-center gap-2 cursor-pointer text-[var(--mn-mute)] hover:text-[var(--mn-paper)] transition-colors"
              >
                <ImageIcon className="w-6 h-6" />
                <span className="font-body text-xs">Clique para selecionar uma imagem</span>
              </div>
            )}

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              ref={fileInputRef}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUploadIllustration(file);
              }}
              className="hidden"
            />
          </div>
        )}

        {block.type === 'separator' && (
          <div className="flex items-center justify-between py-2">
            <div className="font-display tracking-[0.3em] text-lg text-[var(--mn-yellow)] text-center flex-1">
              {SEPARATOR_LABEL[block.style].glyph}
            </div>
            <div className="flex items-center gap-1.5 text-xs font-body text-[var(--mn-mute)]">
              {(['scene', 'time', 'pov', 'line'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() =>
                    onUpdate((b) => ({ ...(b as SeparatorEditorBlock), style: s }))
                  }
                  className={`px-2 py-0.5 border font-body text-xs ${
                    block.style === s
                      ? 'border-[var(--mn-yellow)] text-[var(--mn-yellow)] font-bold'
                      : 'border-[var(--mn-line)]'
                  }`}
                >
                  {SEPARATOR_LABEL[s].label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
