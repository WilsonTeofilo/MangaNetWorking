package com.manganetworking.domain.relational;

import jakarta.persistence.*;

import java.util.UUID;

/**
 * Relação arquivo -> capítulo, usada pelo controle de acesso às páginas de capítulo servidas pelo
 * storage.
 *
 * <p>Substitui a busca por {@code LIKE} em {@code chapters.pages_json}: o {@code filename} é a chave
 * de consulta (índice único {@code uq_chapter_files_filename}), o que torna a verificação do guard
 * uma busca exata e indexada em vez de uma varredura com falso positivo de substring.</p>
 *
 * <p>Mantida como referência por id (sem associação JPA a {@link ChapterEntity}) porque o guard só
 * precisa localizar o capítulo; a associação não é navegada nem serializada.</p>
 */
@Entity
@Table(name = "chapter_files")
public class ChapterFileEntity {
    public static final int PENDING_CHAPTER_UPLOAD = -1;
    public static final int PUBLIC_UPLOAD = -2;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    /** Nulo após desvinculação. O nome continua reservado e a mídia fica inacessível. */
    @Column(name = "chapter_id")
    private UUID chapterId;

    @Column(nullable = false, length = 255, unique = true)
    private String filename;

    /** Ordem da página dentro do capítulo (0-based). */
    @Column(nullable = false)
    private Integer position;

    @Column(name = "uploader_id")
    private UUID uploaderId;

    public ChapterFileEntity() {}

    public ChapterFileEntity(UUID chapterId, String filename, Integer position) {
        this.chapterId = chapterId;
        this.filename = filename;
        this.position = position;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getChapterId() { return chapterId; }
    public void setChapterId(UUID chapterId) { this.chapterId = chapterId; }

    public String getFilename() { return filename; }
    public void setFilename(String filename) { this.filename = filename; }

    public Integer getPosition() { return position; }
    public void setPosition(Integer position) { this.position = position; }
    public UUID getUploaderId() { return uploaderId; }
    public void setUploaderId(UUID uploaderId) { this.uploaderId = uploaderId; }
}
