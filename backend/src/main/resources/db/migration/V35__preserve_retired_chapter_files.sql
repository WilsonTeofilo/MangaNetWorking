-- A linha sem capítulo reserva o nome de uma antiga página e bloqueia seu acesso.
ALTER TABLE chapter_files
    ALTER COLUMN chapter_id DROP NOT NULL,
    DROP CONSTRAINT chapter_files_chapter_id_fkey,
    ADD CONSTRAINT chapter_files_chapter_id_fkey
        FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE SET NULL;
