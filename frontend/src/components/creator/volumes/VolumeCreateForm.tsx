import React from 'react';
import { Check, Loader2, Upload, X } from 'lucide-react';
import { Button } from '../../ui/Button';

export interface VolumeCreateFormProps {
  volumeNumber: number;
  title: string;
  onTitleChange: (next: string) => void;
  coverUrl: string | null;
  onRemoveCover: () => void;
  onPickCoverFile: (file: File) => void;
  coverInputRef: React.RefObject<HTMLInputElement | null>;
  submitting: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function VolumeCreateForm({
  volumeNumber,
  title,
  onTitleChange,
  coverUrl,
  onRemoveCover,
  onPickCoverFile,
  coverInputRef,
  submitting,
  onSubmit,
}: VolumeCreateFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink)] p-4 space-y-3"
    >
      <p className="font-pixel text-[11px] uppercase text-[var(--mn-yellow)]">
        CRIAR VOLUME #{volumeNumber}
      </p>
      <div className="flex flex-col sm:flex-row gap-4 items-start">
        <div className="shrink-0">
          {coverUrl ? (
            <div className="relative w-20 h-28 border-2 border-[var(--mn-line)] overflow-hidden bg-black">
              <img src={coverUrl} alt="Capa do volume" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={onRemoveCover}
                className="absolute top-1 right-1 bg-black/80 text-[var(--mn-red)] p-0.5"
                title="Remover capa"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="w-20 h-28 border-2 border-dashed border-[var(--mn-line)] hover:border-[var(--mn-yellow)] flex flex-col items-center justify-center gap-1 font-pixel text-[10px] uppercase text-[var(--mn-mute)]"
            >
              <Upload className="w-4 h-4" />
              <span>CAPA</span>
            </button>
          )}
          <input
            ref={coverInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onPickCoverFile(file);
              e.target.value = '';
            }}
            className="hidden"
          />
        </div>

        <div className="flex-1 w-full space-y-2">
          <label
            htmlFor="mn-new-volume-title"
            className="block font-body text-xs font-semibold text-[var(--mn-mute)] uppercase"
          >
            TÍTULO DO VOLUME (OPCIONAL)
          </label>
          <input
            id="mn-new-volume-title"
            type="text"
            maxLength={150}
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={`Ex: Volume ${volumeNumber} — O Despertar`}
            className="w-full bg-[var(--mn-ink-2)] border-2 border-[var(--mn-line)] px-3 py-2 font-body text-sm text-[var(--mn-paper)] focus:outline-none focus:border-[var(--mn-yellow)]"
          />
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="submit"
              variant="primary"
              disabled={submitting}
              className="!px-4 !py-2 text-xs inline-flex items-center gap-1.5"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> CRIANDO...
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" /> CRIAR VOLUME
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
