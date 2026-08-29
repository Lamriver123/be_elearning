CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$
BEGIN
  CREATE TYPE vocabulary_words_sentence_requirement_enum AS ENUM ('OFF', 'ONCE', 'ALWAYS');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE vocabulary_words
ADD COLUMN IF NOT EXISTS sentence_requirement vocabulary_words_sentence_requirement_enum NOT NULL DEFAULT 'ONCE';

DO $$
BEGIN
  CREATE TYPE student_vocabulary_sentences_status_enum AS ENUM ('PENDING', 'REVIEWED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS student_vocabulary_sentences (
  id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  word_id uuid NOT NULL REFERENCES vocabulary_words(id) ON DELETE CASCADE,
  sentence text NOT NULL,
  status student_vocabulary_sentences_status_enum NOT NULL DEFAULT 'PENDING',
  feedback text,
  reviewer_id uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at timestamp,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_student_vocabulary_sentences_student_word
ON student_vocabulary_sentences(student_id, word_id);

CREATE INDEX IF NOT EXISTS idx_student_vocabulary_sentences_word_status
ON student_vocabulary_sentences(word_id, status);
