import { useState } from 'react';
import { BookMarked, FileText, Link2 } from 'lucide-react';
import { ChapterPublishWizard } from '../components/creator/ChapterPublishWizard';
import { CreatorVolumesPanel } from '../components/creator/volumes/CreatorVolumesPanel';
import { CreatorPublishedChaptersList } from '../components/creator/CreatorPublishedChaptersList';
import { CreatorWorkPicker } from '../components/creator/CreatorWorkPicker';
import { useCreatorChaptersData } from '../components/creator/useCreatorChaptersData';
import { BetaReaderTokenPanel } from '../components/creator/betareader/BetaReaderTokenPanel';
import { StoryBiblePanel } from '../components/creator/storybible/StoryBiblePanel';
import { Button } from '../components/ui/Button';

type WorkSectionTab = 'chapters' | 'beta-reader' | 'story-bible';

export function CreatorChaptersPage() {
  const [workSection, setWorkSection] = useState<WorkSectionTab>('chapters');
  const data = useCreatorChaptersData();
  const { selectedWork, editing } = data;

  return (
    <section className="mn-container py-10 space-y-6">
      <header className="border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink-2)] p-6 shadow-[6px_6px_0_var(--mn-yellow)]">
        <p className="font-pixel text-[11px] tracking-widest text-[var(--mn-mute)] uppercase">
          Criador
        </p>
        <h1 className="font-display text-3xl sm:text-4xl text-[var(--mn-paper)] uppercase mt-1 flex items-center gap-3">
          <FileText size={26} className="text-[var(--mn-yellow)]" /> Capítulos & Volumes
        </h1>
        <p className="mt-2 text-sm text-[var(--mn-mute)]">
          Escolha a obra, organize volumes, publique capítulos, gere links de Beta Reader ou gerencie o Story Bible.
        </p>
      </header>

      {data.error && (
        <p
          role="alert"
          className="border-2 border-[var(--mn-red)] bg-[var(--mn-ink-2)] p-3 font-body text-sm text-[var(--mn-paper)]"
        >
          {data.error}
        </p>
      )}

      <CreatorWorkPicker
        works={data.works}
        loading={data.loading}
        selectedWork={selectedWork}
        onSelectWork={(workId) => {
          data.setSelectedWorkId(workId);
          data.setEditing(null);
        }}
      />

      {selectedWork && !editing && (
        <div
          role="tablist"
          aria-label="Seções da obra selecionada"
          className="flex flex-wrap gap-2 border-b-2 border-[var(--mn-line)] pb-3"
        >
          {[
            { id: 'chapters' as const, label: 'Capítulos & Volumes', Icon: FileText },
            { id: 'beta-reader' as const, label: 'Beta Reader (48h)', Icon: Link2 },
            { id: 'story-bible' as const, label: 'Story Bible / Glossário', Icon: BookMarked },
          ].map(({ id, label, Icon }) => {
            const active = workSection === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setWorkSection(id)}
                className={`inline-flex items-center gap-2 px-4 py-2 border-2 font-pixel text-[11px] uppercase transition-colors ${
                  active
                    ? 'border-[var(--mn-yellow)] bg-[var(--mn-yellow)] text-[var(--mn-ink)]'
                    : 'border-[var(--mn-line)] bg-[var(--mn-ink-2)] text-[var(--mn-paper)] hover:border-[var(--mn-yellow)]'
                }`}
              >
                <Icon size={14} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      )}

      {selectedWork && !editing && workSection === 'beta-reader' && (
        <BetaReaderTokenPanel
          workId={selectedWork.id}
          chapters={data.chapters.map((c) => ({ chapterNumber: c.chapterNumber, title: c.title, visibility: c.visibility }))}
        />
      )}

      {selectedWork && !editing && workSection === 'story-bible' && (
        <StoryBiblePanel workId={selectedWork.id} />
      )}

      {selectedWork && !editing && workSection === 'chapters' && (
        <>
          <CreatorVolumesPanel
            workId={selectedWork.id}
            workFormat={selectedWork.format}
            volumes={data.volumes}
            loading={data.volumesLoading}
            onVolumesChanged={data.triggerReload}
          />
          <CreatorPublishedChaptersList
            workFormat={selectedWork.format}
            chapters={data.chapters}
            chaptersLoading={data.chaptersLoading}
            volumes={data.volumes}
            movingChapterId={data.movingChapterId}
            loadingChapterNumber={data.loadingChapterNumber}
            onMoveChapterVolume={(ch, volId) => void data.handleMoveChapterVolume(ch, volId)}
            onEditChapter={(ch) => void data.handleEditChapter(ch)}
            onDeleteChapter={(ch) => void data.removeChapter(ch)}
            onToggleVisibility={(ch) => void data.handleToggleVisibility(ch)}
            togglingVisibilityId={data.togglingVisibilityId}
          />
        </>
      )}

      {selectedWork && (workSection === 'chapters' || editing) && (
        <>
          {editing && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--mn-ok)] bg-[var(--mn-ink-2)] px-4 py-3">
              <p className="font-pixel text-[11px] uppercase text-[var(--mn-ok)]">
                Editando o capítulo #{editing.chapterNumber} — “{editing.title}”
              </p>
              <Button variant="ghost" onClick={() => data.setEditing(null)}>
                CANCELAR EDIÇÃO
              </Button>
            </div>
          )}
          <ChapterPublishWizard
            key={editing ? `${selectedWork.id}-edicao-${editing.chapterNumber}` : `${selectedWork.id}-novo`}
            workId={selectedWork.id}
            workTitle={selectedWork.title}
            workFormat={selectedWork.format}
            publicationType={selectedWork.publicationType ?? 'SERIALIZED'}
            nextChapterNumber={editing?.chapterNumber ?? data.suggestedNextChapterNumber}
            draft={editing}
            existingChapterNumbers={data.allExistingChapterNumbers}
            volumes={data.volumes}
            onPublished={() => {
              data.triggerReload();
              data.reloadWorks();
            }}
          />
        </>
      )}
    </section>
  );
}
