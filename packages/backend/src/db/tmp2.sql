-- PHILO CORRECTOR Database Schema
-- SQLite database for Moroccan 2BAC Philosophy AI Grader

-- Enable foreign keys
PRAGMA foreign_keys = ON;

-- Users table (students)
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    academic_stream TEXT NOT NULL, -- SMA, SMB, PC, SVT, Economics, Humanities, etc.
    grade_level TEXT DEFAULT '2BAC',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_login_at DATETIME,
    is_active BOOLEAN DEFAULT 1,
    preferences TEXT -- JSON for user preferences
);

-- Assignments table
CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT,
    assignment_type TEXT NOT NULL, -- 'philosophical_text', 'quotation', 'open_question'
    assignment_question TEXT NOT NULL,
    original_text TEXT, -- The philosophical text/quotation if provided
    student_answer_text TEXT, -- Typed answer
    student_answer_file_path TEXT, -- Path to uploaded file (image/PDF)
    student_answer_file_type TEXT, -- 'image', 'pdf'
    ocr_extracted_text TEXT, -- Text extracted via OCR
    academic_stream TEXT NOT NULL,
    grade_level TEXT DEFAULT '2BAC', -- 'TC', '1BAC', '2BAC'
    status TEXT DEFAULT 'pending', -- 'pending', 'processing', 'completed', 'failed'
    processing_error TEXT,
    grading_rubric TEXT, -- JSON for custom rubric
    teacher_documents TEXT, -- JSON array of teacher document paths
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    completed_at DATETIME
);

-- Corrections table (detailed correction results)
CREATE TABLE IF NOT EXISTS corrections (
    id TEXT PRIMARY KEY,
    assignment_id TEXT NOT NULL UNIQUE REFERENCES assignments(id) ON DELETE CASCADE,
    overall_grade REAL NOT NULL, -- Out of 20
    understanding_score REAL DEFAULT 0, -- Out of 4
    analysis_score REAL DEFAULT 0, -- Out of 5
    discussion_score REAL DEFAULT 0, -- Out of 5
    synthesis_score REAL DEFAULT 0, -- Out of 3
    formal_score REAL DEFAULT 0, -- Out of 3
    general_assessment TEXT, -- Teacher's general comment
    strengths TEXT, -- JSON array
    weaknesses TEXT, -- JSON array
    missing_elements TEXT, -- JSON array
    improvement_plan TEXT, -- JSON array
    improved_model TEXT, -- Improved version of weakest paragraph
    sentence_corrections TEXT, -- JSON array of sentence-by-sentence corrections
    error_details TEXT, -- JSON array of detailed errors
    score_evidence TEXT, -- JSON array of rubric scores with essay evidence
    ai_model_used TEXT,
    processing_time_ms INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Error categories for detailed error tracking
CREATE TABLE IF NOT EXISTS error_categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    name_ar TEXT NOT NULL,
    description TEXT,
    severity TEXT DEFAULT 'medium' -- 'low', 'medium', 'high', 'critical'
);

-- Assignment errors (linking corrections to error categories)
CREATE TABLE IF NOT EXISTS assignment_errors (
    id TEXT PRIMARY KEY,
    correction_id TEXT NOT NULL REFERENCES corrections(id) ON DELETE CASCADE,
    error_category_id TEXT NOT NULL REFERENCES error_categories(id),
    original_sentence TEXT NOT NULL,
    corrected_sentence TEXT,
    explanation TEXT NOT NULL,
    explanation_ar TEXT NOT NULL,
    position_start INTEGER, -- Character position in original text
    position_end INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Knowledge base for Moroccan philosophy curriculum
CREATE TABLE IF NOT EXISTS knowledge_base (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL, -- 'concept', 'philosopher', 'argument', 'methodology', 'rubric', 'curriculum'
    subcategory TEXT,
    title TEXT NOT NULL,
    title_ar TEXT NOT NULL,
    content TEXT NOT NULL,
    content_ar TEXT NOT NULL,
    academic_streams TEXT, -- JSON array of applicable streams
    module_number INTEGER, -- 1-4 for the four modules
    tags TEXT, -- JSON array
    source TEXT, -- 'official_curriculum', 'reference', 'ai_generated'
    is_verified BOOLEAN DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Student progress tracking
CREATE TABLE IF NOT EXISTS student_progress (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    understanding_score REAL,
    analysis_score REAL,
    discussion_score REAL,
    synthesis_score REAL,
    formal_score REAL,
    overall_grade REAL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Learning mode conversations
CREATE TABLE IF NOT EXISTS learning_conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id TEXT REFERENCES assignments(id) ON DELETE SET NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    question_ar TEXT,
    answer_ar TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Settings table for configurable rubrics and preferences
CREATE TABLE IF NOT EXISTS settings (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE, -- NULL for global settings
    key TEXT NOT NULL,
    value TEXT NOT NULL, -- JSON value
    description TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, key)
);

-- File uploads tracking
CREATE TABLE IF NOT EXISTS file_uploads (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    assignment_id TEXT REFERENCES assignments(id) ON DELETE SET NULL,
    original_filename TEXT NOT NULL,
    stored_filename TEXT NOT NULL,
    file_path TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    status TEXT DEFAULT 'uploaded', -- 'uploaded', 'processing', 'completed', 'failed'
    ocr_result TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_assignments_user_id ON assignments(user_id);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON assignments(status);
CREATE INDEX IF NOT EXISTS idx_assignments_created_at ON assignments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_corrections_assignment_id ON corrections(assignment_id);
CREATE INDEX IF NOT EXISTS idx_student_progress_user_id ON student_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_student_progress_created_at ON student_progress(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_learning_conversations_user_id ON learning_conversations(user_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_base_category ON knowledge_base(category);
CREATE INDEX IF NOT EXISTS idx_knowledge_base_module ON knowledge_base(module_number);
CREATE INDEX IF NOT EXISTS idx_file_uploads_user_id ON file_uploads(user_id);
CREATE INDEX IF NOT EXISTS idx_settings_user_id_key ON settings(user_id, key);
