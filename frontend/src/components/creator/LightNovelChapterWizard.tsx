import { ChapterVisibilitySelector } from './ChapterVisibilitySelector';
import { useLightNovelEditor } from './novel/useLightNovelEditor';
import { NovelWizardHeader } from './novel/NovelWizardHeader';
import { NovelWizardAlerts } from './novel/NovelWizardAlerts';
import { NovelWizardFooter } from './novel/NovelWizardFooter';
import { NovelDetailsStep } from './novel/NovelDetailsStep';
import { NovelBlockEditorStep } from './novel/NovelBlockEditorStep';
import { NovelReviewStep } from './novel/NovelReviewStep';
import { NovelPublishStep } from './novel/NovelPublishStep';
import { NovelReaderPreviewModal } from './novel/NovelReaderPreviewModal';
import type { VolumeSummaryDto } from '../../api/workApi';

export { type ChapterDraft } from './novel/novelEditorTypes';

interface LightNovelChapterWizardProps {
  workId: string;
  workTitle: string;
  nextChapterNumber: number;
  existingChapterNumbers?: number[];
  volumes?: VolumeSummaryDto[];
  editingNumber?: number | null;
  draft?: import('./novel/novelEditorTypes').ChapterDraft | null;
  onSaved?: () => void;
  onPublished?: (message: string) => void;
  onCancel?: () => void;
  draftStorageKey?: string | null;
}

export function LightNovelChapterWizard({
  workId,
  workTitle,
  nextChapterNumber,
  existingChapterNumbers = [],
  volumes = [],
  editingNumber,
  draft,
  onSaved,
  onPublished,
  onCancel,
  draftStorageKey,
}: LightNovelChapterWizardProps) {
  const effectiveEditingNumber = editingNumber ?? draft?.chapterNumber ?? null;
  const handleSaved = (message: string) => {
    onSaved?.();
    onPublished?.(message);
  };

  const editor = useLightNovelEditor({
    workId,
    nextChapterNumber,
    draft,
    editingNumber: effectiveEditingNumber,
    existingChapterNumbers,
    volumes,
    onSaved: handleSaved,
    storageKeyOverride: draftStorageKey ?? null,
  });

  const isEditing = effectiveEditingNumber !== null && effectiveEditingNumber !== undefined;
  const publishBlockingReasons: string[] = [];
  if (editor.scheduleError) publishBlockingReasons.push(editor.scheduleError);
  if (editor.titleError) publishBlockingReasons.push(editor.titleError);
  if (editor.typeError) publishBlockingReasons.push(editor.typeError);
  if (editor.structureErrors.length > 0) publishBlockingReasons.push(...editor.structureErrors);
  if (editor.uploading) publishBlockingReasons.push('Aguarde o envio das ilustrações terminar.');
  if (editor.visibility !== 'PRIVATE' && !editor.editorial.valid) {
    for (const message of editor.editorial.errors) {
      if (!publishBlockingReasons.includes(message)) publishBlockingReasons.push(message);
    }
  }
  const uniqueBlockingReasons = Array.from(new Set(publishBlockingReasons));
  const canPublish = uniqueBlockingReasons.length === 0;

  return (
    <div className="space-y-6">
      {/* 1. Header do Wizard e Barra de Navegação de Steps */}
      <NovelWizardHeader
        workTitle={workTitle}
        isEditing={isEditing}
        editingNumber={effectiveEditingNumber}
        currentStep={editor.step}
        maxStep={editor.maxStep}
        onGoToStep={editor.goToStep}
      />

      {/* 2. Barra de Alertas: Rascunho Recuperável / Feedback de Autosave */}
      <NovelWizardAlerts
        recoverable={editor.recoverable}
        onRestoreDraft={editor.restoreDraft}
        onDiscardDraft={editor.discardStoredDraft}
        error={editor.error}
        success={editor.success}
      />

      {/* 3. Renderização Modular da Etapa Atual */}
      <div className="py-2">
        {editor.step === 1 && (
          <NovelDetailsStep
            chapterType={editor.chapterType}
            setChapterType={editor.setChapterType}
            chapterTitle={editor.chapterTitle}
            setChapterTitle={editor.setChapterTitle}
            releaseDate={editor.releaseDate}
            setReleaseDate={editor.setReleaseDate}
            volumes={volumes}
            selectedVolumeId={editor.selectedVolumeId}
            setSelectedVolumeId={editor.setSelectedVolumeId}
            coverPreview={editor.coverPreview}
            coverInputRef={editor.coverInputRef}
            onCoverFileSelected={editor.selectCoverFile}
            onOpenCrop={() => editor.setCoverCropOpen(true)}
            onRemoveCover={editor.removeCover}
            cropOpen={editor.coverCropOpen}
            onCloseCrop={() => editor.setCoverCropOpen(false)}
            onCropConfirmed={editor.cropConfirmed}
            titleError={editor.titleError}
            typeError={editor.typeError}
            prologueTaken={editor.prologueTaken}
            editingNumber={effectiveEditingNumber}
            nextChapterNumber={editor.nextChapterNumber}
            markDirty={editor.markDirty}
          />
        )}

        {editor.step === 2 && (
          <NovelBlockEditorStep
            chapterTitle={editor.chapterTitle}
            chapterType={editor.chapterType}
            blocks={editor.blocks}
            totalChars={editor.totalChars}
            totalWords={editor.totalWords}
            illustrationCount={editor.illustrationCount}
            selectedVolume={editor.selectedVolume}
            projectedVolumeIllustrations={editor.projectedVolumeIllustrations}
            volumeMaxIllustrations={editor.volumeMaxIllustrations}
            volumeQuotaExceeded={editor.volumeQuotaExceeded}
            authorNoteTop={editor.authorNoteTop}
            setAuthorNoteTop={editor.setAuthorNoteTop}
            authorNoteBottom={editor.authorNoteBottom}
            setAuthorNoteBottom={editor.setAuthorNoteBottom}
            zenMode={editor.zenMode}
            setZenMode={editor.setZenMode}
            editorial={editor.editorial}
            structureErrors={editor.structureErrors}
            fileDropActive={editor.fileDropActive}
            setFileDropActive={editor.setFileDropActive}
            dragIndex={editor.dragIndex}
            setDragIndex={editor.setDragIndex}
            overIndex={editor.overIndex}
            setOverIndex={editor.setOverIndex}
            textareaRefs={editor.textareaRefs}
            blockInputRefs={editor.blockInputRefs}
            updateBlock={editor.updateBlock}
            addBlockAt={editor.addBlockAt}
            removeBlock={editor.removeBlock}
            moveBlock={editor.moveBlock}
            handleIllustrationUpload={editor.handleIllustrationUpload}
            markDirty={editor.markDirty}
          />
        )}

        {editor.step === 2 && !editor.zenMode && (
          <ChapterVisibilitySelector value={editor.visibility} onChange={editor.setVisibility}
            disabled={editor.busy} showProseRelaxedNotice />
        )}

        {editor.step === 3 && (
          <NovelReviewStep
            privateChapter={editor.visibility === 'PRIVATE'}
            scheduleError={editor.scheduleError}
            chapterTitle={editor.chapterTitle}
            chapterType={editor.chapterType}
            totalChars={editor.totalChars}
            totalWords={editor.totalWords}
            illustrationCount={editor.illustrationCount}
            textBlockCount={editor.textBlockCount}
            systemBoxCount={editor.systemBoxCount}
            authorNoteTop={editor.authorNoteTop}
            authorNoteBottom={editor.authorNoteBottom}
            selectedVolume={editor.selectedVolume}
            projectedVolumeIllustrations={editor.projectedVolumeIllustrations}
            volumeMaxIllustrations={editor.volumeMaxIllustrations}
            volumeQuotaExceeded={editor.volumeQuotaExceeded}
            blocks={editor.blocks}
            editorial={editor.editorial}
            structureErrors={editor.structureErrors}
            isScheduled={editor.isScheduled}
            scheduledDate={editor.scheduledDate}
            onOpenPreview={() => editor.setShowPreview(true)}
          />
        )}

        {editor.step === 4 && (
          <NovelPublishStep
            busy={editor.busy}
            isEditing={isEditing}
            isScheduled={editor.isScheduled}
            scheduledDate={editor.scheduledDate}
            visibility={editor.visibility}
            onChangeVisibility={editor.setVisibility}
            onPublish={editor.handlePublish}
            canPublish={canPublish}
            blockingReasons={uniqueBlockingReasons}
          />
        )}
      </div>

      {/* 4. Rodapé de Navegação do Wizard */}
      <div role="status" className="text-sm text-[var(--mn-mute)]">
        {editor.busy ? 'Salvando no servidor…' : editor.dirty && !editor.autosaveError ? 'Salvando neste dispositivo…' : null}
        {editor.coverFile && !editor.coverUrl && ' A capa selecionada precisa ser reenviada se você sair antes de salvar no servidor.'}
      </div>
      <NovelWizardFooter
        currentStep={editor.step}
        maxStep={editor.maxStep}
        savedAt={editor.dirty ? null : editor.savedAt}
        autosaveError={editor.autosaveError}
        onGoToStep={editor.goToStep}
        onCancel={onCancel}
      />

      {/* Modal de Prévia Fiel */}
      <NovelReaderPreviewModal
        isOpen={editor.showPreview}
        chapterTitle={editor.chapterTitle}
        blocks={editor.blocks}
        authorNoteTop={editor.authorNoteTop}
        authorNoteBottom={editor.authorNoteBottom}
        onClose={() => editor.setShowPreview(false)}
      />
    </div>
  );
}
