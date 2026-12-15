package com.manganetworking.service.work;

import com.manganetworking.config.security.SecurityContextUtils;
import com.manganetworking.domain.relational.ChapterFileEntity;
import com.manganetworking.repository.jpa.ChapterFileRepository;
import com.manganetworking.service.storage.FileStorageService;
import com.manganetworking.util.StorageFileNames;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Component
public class ChapterMediaService {
    private static final Logger log = LoggerFactory.getLogger(ChapterMediaService.class);
    private final ChapterFileRepository chapterFileRepository;
    private final FileStorageService fileStorageService;

    public ChapterMediaService(ChapterFileRepository chapterFileRepository, FileStorageService fileStorageService) {
        this.chapterFileRepository = chapterFileRepository;
        this.fileStorageService = fileStorageService;
    }

    public void replaceChapterFiles(UUID chapterId, List<String> pages) {
        if (chapterId == null) {
            return;
        }
        Map<String, ChapterFileEntity> existing = new LinkedHashMap<>();
        for (ChapterFileEntity file : chapterFileRepository.findByChapterId(chapterId)) {
            existing.put(file.getFilename(), file);
        }
        Map<String, Integer> next = new LinkedHashMap<>();
        if (pages == null) {
            pages = List.of();
        }
        for (int i = 0; i < pages.size(); i++) {
            String filename = StorageFileNames.fromPageToken(pages.get(i));
            if (filename != null) {
                next.putIfAbsent(filename, i);
            }
        }

        List<ChapterFileEntity> newFiles = new ArrayList<>();
        for (var entry : next.entrySet()) {
            ChapterFileEntity file = existing.remove(entry.getKey());
            if (file != null) {
                file.setPosition(entry.getValue());
            } else {
                var pending = chapterFileRepository.findOneByFilename(entry.getKey()).orElse(null);
                if (pending != null
                        && pending.getPosition() == ChapterFileEntity.PENDING_CHAPTER_UPLOAD
                        && pending.getChapterId() == null
                        && SecurityContextUtils.requireCurrentUserId().equals(pending.getUploaderId())) {
                    pending.setChapterId(chapterId);
                    pending.setPosition(entry.getValue());
                    continue;
                }
                if (pending != null || chapterFileRepository.existsByFilename(entry.getKey())
                        || (SecurityContextUtils.getCurrentSession().isPresent() && fileStorageService.exists(entry.getKey()))) {
                    throw new IllegalArgumentException("A mídia já pertence a outro capítulo ou foi retirada. Envie o arquivo novamente.");
                }
                newFiles.add(new ChapterFileEntity(chapterId, entry.getKey(), entry.getValue()));
            }
        }
        // Preserva o registro na mesma transação que remove a referência editorial.
        existing.values().forEach(file -> file.setChapterId(null));
        if (!newFiles.isEmpty()) {
            chapterFileRepository.saveAll(newFiles);
        }
        chapterFileRepository.flush();
        deleteRetiredFilesAfterCommit(List.copyOf(existing.keySet()));
    }

    public void removeChapterFiles(UUID chapterId) {
        replaceChapterFiles(chapterId, List.of());
    }

    private void deleteRetiredFilesAfterCommit(List<String> filenames) {
        if (filenames.isEmpty()) {
            return;
        }

        if (TransactionSynchronizationManager.isActualTransactionActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    deleteSafely(filenames);
                }
            });
        } else {
            deleteSafely(filenames);
        }
    }

    private void deleteSafely(List<String> filenames) {
        for (String filename : filenames) {
            try {
                fileStorageService.deleteFile(filename);
            } catch (RuntimeException ex) {
                log.warn("[STORAGE] Falha ao remover arquivo órfão {}: {}", filename, ex.getMessage());
            }
        }
    }

}
