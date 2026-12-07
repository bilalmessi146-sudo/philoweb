// API Types
export interface User {
  id: string;
  email: string;
  fullName: string;
  academicStream: AcademicStream;
  gradeLevel: GradeLevel;
  createdAt: string;
  preferences?: UserPreferences;
}

export type GradeLevel = 'TC' | '1BAC' | '2BAC';

export type AcademicStream =
  | 'SM'
  | 'SE'
  | 'SMA'
  | 'SMB'
  | 'SP'
  | 'SVT'
  | 'ECO'
  | 'HUM'
  | 'ORIG'
  | 'TECH'
  | 'PC'
  | 'Economics'
  | 'Humanities'
  | 'Other';

export interface UserPreferences {
  theme: 'dark' | 'light';
  language: 'ar' | 'fr';
  notifications: boolean;
  gradingRubric: GradingRubric;
  preferredAIModel: string;
  autoSave: boolean;
}

export interface GradingRubric {
  understanding: number; // out of 4
  analysis: number; // out of 5
  discussion: number; // out of 5
  synthesis: number; // out of 3
  formal: number; // out of 3
}

export interface Assignment {
  id: string;
  userId: string;
  title?: string;
  assignmentType: AssignmentType;
  assignmentQuestion: string;
  originalText?: string;
  studentAnswerText?: string;
  studentAnswerFilePath?: string;
  studentAnswerFileType?: 'image' | 'pdf';
  ocrExtractedText?: string;
  academicStream: AcademicStream;
  gradeLevel?: GradeLevel;
  status: AssignmentStatus;
  processingError?: string;
  gradingRubric?: GradingRubric;
  teacherDocuments?: string[];
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  overallGrade?: number | null;
  understandingScore?: number | null;
  analysisScore?: number | null;
  discussionScore?: number | null;
  synthesisScore?: number | null;
  formalScore?: number | null;
  correctedAt?: string;
  correction?: Correction;
}

export type AssignmentType = 'philosophical_text' | 'quotation' | 'open_question';
export type AssignmentStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface Correction {
  id: string;
  assignmentId: string;
  overallGrade: number;
  understandingScore: number;
  analysisScore: number;
  discussionScore: number;
  synthesisScore: number;
  formalScore: number;
  generalAssessment: string;
  strengths: string[];
  weaknesses: string[];
  missingElements: string[];
  improvementPlan: string[];
  improvedModel: string;
  sentenceCorrections: SentenceCorrection[];
  errorDetails: ErrorDetail[];
  aiModelUsed: string;
  processingTimeMs: number;
  createdAt: string;
  scoreEvidence?: CorrectionScoreEvidence[];
  
  // Joined from assignment
  assignmentType?: AssignmentType;
  assignmentQuestion?: string;
  originalText?: string;
  studentAnswerText?: string;
  academicStream?: AcademicStream;
}

export interface CorrectionScoreEvidence {
  criterion: 'understanding' | 'analysis' | 'discussion' | 'synthesis' | 'formal';
  score: number;
  maxScore: number;
  evidence: string;
  reasoning: string;
}

export interface SentenceCorrection {
  original: string;
  corrected: string;
  errorType: ErrorCategory;
  explanation: string;
}

export interface ErrorDetail {
  category: ErrorCategory;
  originalSentence: string;
  correctedSentence: string;
  explanation: string;
  explanationAr: string;
}

export type ErrorCategory = 
  | 'philosophical' 
  | 'methodological' 
  | 'argumentative' 
  | 'conceptual' 
  | 'historical' 
  | 'linguistic' 
  | 'relevance';

export interface ErrorCategoryInfo {
  id: ErrorCategory;
  name: string;
  nameAr: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

export interface KnowledgeEntry {
  id: string;
  category: KnowledgeCategory;
  subcategory?: string;
  title: string;
  titleAr: string;
  content: string;
  contentAr: string;
  academicStreams?: AcademicStream[];
  moduleNumber?: number;
  tags?: string[];
  source: 'official_curriculum' | 'reference' | 'ai_generated';
  isVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export type KnowledgeCategory = 'concept' | 'philosopher' | 'argument' | 'methodology' | 'rubric' | 'curriculum';

export interface LearningConversation {
  id: string;
  userId: string;
  assignmentId?: string;
  question: string;
  answer: string;
  questionAr?: string;
  answerAr?: string;
  createdAt: string;
}

export interface StudentProgress {
  id: string;
  userId: string;
  assignmentId: string;
  understandingScore: number;
  analysisScore: number;
  discussionScore: number;
  synthesisScore: number;
  formalScore: number;
  overallGrade: number;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// API Request/Response types
export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  academicStream: AcademicStream;
  gradeLevel?: GradeLevel;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: User;
  message: string;
}

export interface CreateAssignmentRequest {
  title?: string;
  assignmentType: AssignmentType;
  assignmentQuestion: string;
  originalText?: string;
  studentAnswerText?: string;
  academicStream: AcademicStream;
  gradeLevel?: GradeLevel;
  gradingRubric?: GradingRubric;
  teacherDocuments?: string[];
}

export interface UpdateProfileRequest {
  fullName?: string;
  academicStream?: AcademicStream;
  gradeLevel?: GradeLevel;
  preferences?: Partial<UserPreferences>;
}

export interface LearningQuestionRequest {
  question: string;
  questionAr?: string;
}

export interface SettingsUpdateRequest {
  value: unknown;
}

// Chart data types
export interface ChartDataPoint {
  date: string;
  grade: number;
  understanding: number;
  analysis: number;
  discussion: number;
  synthesis: number;
  formal: number;
}

export interface SkillRadarData {
  subject: string;
  score: number;
  maxScore: number;
}