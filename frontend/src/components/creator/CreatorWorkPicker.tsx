import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { CreatorWorkSummaryDto } from '../../api/workApi';

interface CreatorWorkPickerProps {
  works: CreatorWorkSummaryDto[];
  loading: boolean;
  selectedWork: CreatorWorkSummaryDto | null;
  onSelectWork: (workId: string) => void;
}

export function CreatorWorkPicker({
  works,
  loading,
  selectedWork,
  onSelectWork,
}: CreatorWorkPickerProps) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 space-y-3">
      <p className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">Obra selecionada</p>
      {loading ? (
        <p className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">
          Carregando suas obras...
        </p>
      ) : works.length === 0 ? (
        <p className="font-body text-sm text-[var(--mn-mute)]">
          Você ainda não tem obra. Crie a obra em{' '}
          <strong className="text-[var(--mn-paper)]">Minhas obras</strong> antes de publicar um
          capítulo.
        </p>
      ) : (
        <div className="relative">
          <button
            type="button"
            onClick={() => setPickerOpen((open) => !open)}
            aria-expanded={pickerOpen}
            className="w-full flex items-center justify-between gap-3 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] px-4 py-3 font-body text-sm text-[var(--mn-paper)] hover:border-[var(--mn-yellow)]"
          >
            <span className="flex items-center gap-3 min-w-0">
              {selectedWork && (
                <img
                  src={selectedWork.coverUrl || '/avatar-placeholder.png'}
                  alt=""
                  className="w-8 h-11 object-cover border border-[var(--mn-line)]"
                />
              )}
              <span className="truncate">
                {selectedWork ? selectedWork.title : 'Escolha a obra'}
              </span>
            </span>
            <ChevronDown
              size={16}
              className={`text-[var(--mn-mute)] transition-transform ${pickerOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {pickerOpen && (
            <ul className="absolute z-20 mt-1 w-full border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] max-h-64 overflow-auto">
              {works.map((work) => (
                <li key={work.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectWork(work.id);
                      setPickerOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2 text-left font-body text-sm text-[var(--mn-paper)] hover:bg-[var(--mn-ink-2)]"
                  >
                    <img
                      src={work.coverUrl || '/avatar-placeholder.png'}
                      alt=""
                      className="w-7 h-9 object-cover border border-[var(--mn-line)]"
                    />
                    <span className="truncate">{work.title}</span>
                    <span className="ml-auto font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
                      {work.totalChapters} cap
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
