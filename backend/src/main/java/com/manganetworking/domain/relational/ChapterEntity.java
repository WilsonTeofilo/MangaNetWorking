package com.manganetworking.domain.relational;

import com.manganetworking.domain.enums.ChapterFormat;
import com.manganetworking.domain.enums.ChapterType;
import com.manganetworking.domain.enums.ChapterVisibility;

import jakarta.persistence.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "chapters", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"work_id", "chapterNumber"})
})
public class ChapterEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "work_id", nullable = false)
    private WorkEntity work;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "volume_id", nullable = false)
    private VolumeEntity volume;

    @Column(nullable = false)
    private Integer chapterNumber;

    @Column(nullable = false, length = 200)
    private String title;

    private String coverUrl;

    @Column(columnDefinition = "TEXT")
    private String pagesJson;

    @Enumerated(EnumType.STRING)
    @Column(name = "chapter_format", nullable = false, length = 20)
    private ChapterFormat format = ChapterFormat.IMAGE_PAGES;

    @Enumerated(EnumType.STRING)
    @Column(name = "chapter_type", nullable = false, length = 20)
    private ChapterType chapterType = ChapterType.REGULAR;

    @Enumerated(EnumType.STRING)
    @Column(name = "visibility", nullable = false, length = 20)
    private ChapterVisibility visibility = ChapterVisibility.PUBLISHED;

    @Column(name = "content_text", columnDefinition = "TEXT")
    private String contentText;

    @Column(name = "blocks_json", columnDefinition = "TEXT")
    private String blocksJson;

    @Column(name = "blocks_version")
    private Integer blocksVersion;

    @Column(name = "author_note_top", length = 2000)
    private String authorNoteTop;

    @Column(name = "author_note_bottom", length = 2000)
    private String authorNoteBottom;

    @Column(nullable = false)
    private LocalDateTime publicReleaseAt;

    @Column(nullable = false)
    private Long views = 0L;

    @Column(nullable = false)
    private Long likes = 0L;

    @Column(nullable = false)
    private Long commentsCount = 0L;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public ChapterEntity() {}

    public boolean isEarlyAccessForMembers() {
        if (publicReleaseAt == null) return false;
        return LocalDateTime.now().isBefore(publicReleaseAt);
    }

    public boolean isPubliclyVisible() {
        return visibility == null || visibility == ChapterVisibility.PUBLISHED;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public WorkEntity getWork() { return work; }
    public void setWork(WorkEntity work) { this.work = work; }

    public VolumeEntity getVolume() { return volume; }
    public void setVolume(VolumeEntity volume) { this.volume = volume; }

    public Integer getChapterNumber() { return chapterNumber; }
    public void setChapterNumber(Integer chapterNumber) { this.chapterNumber = chapterNumber; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getCoverUrl() { return coverUrl; }
    public void setCoverUrl(String coverUrl) { this.coverUrl = coverUrl; }

    public String getPagesJson() { return pagesJson; }
    public void setPagesJson(String pagesJson) { this.pagesJson = pagesJson; }

    public ChapterFormat getFormat() { return format; }
    public void setFormat(ChapterFormat format) { this.format = format; }

    public ChapterType getChapterType() { return chapterType; }
    public void setChapterType(ChapterType chapterType) { this.chapterType = chapterType; }

    public ChapterVisibility getVisibility() { return visibility; }
    public void setVisibility(ChapterVisibility visibility) { this.visibility = visibility; }

    public String getContentText() { return contentText; }
    public void setContentText(String contentText) { this.contentText = contentText; }

    public String getBlocksJson() { return blocksJson; }
    public void setBlocksJson(String blocksJson) { this.blocksJson = blocksJson; }

    public Integer getBlocksVersion() { return blocksVersion; }
    public void setBlocksVersion(Integer blocksVersion) { this.blocksVersion = blocksVersion; }

    public String getAuthorNoteTop() { return authorNoteTop; }
    public void setAuthorNoteTop(String authorNoteTop) { this.authorNoteTop = authorNoteTop; }

    public String getAuthorNoteBottom() { return authorNoteBottom; }
    public void setAuthorNoteBottom(String authorNoteBottom) { this.authorNoteBottom = authorNoteBottom; }

    public LocalDateTime getPublicReleaseAt() { return publicReleaseAt; }
    public void setPublicReleaseAt(LocalDateTime publicReleaseAt) { this.publicReleaseAt = publicReleaseAt; }

    public Long getViews() { return views; }
    public void setViews(Long views) { this.views = views; }

    public Long getLikes() { return likes; }
    public void setLikes(Long likes) { this.likes = likes; }

    public Long getCommentsCount() { return commentsCount; }
    public void setCommentsCount(Long commentsCount) { this.commentsCount = commentsCount; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}
