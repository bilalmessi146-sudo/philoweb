import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import type { 
  User, 
  LoginRequest, 
  RegisterRequest, 
  AuthResponse,
  Assignment,
  CreateAssignmentRequest,
  Correction,
  KnowledgeEntry,
  LearningConversation,
  StudentProgress,
  PaginatedResponse,
  GradingRubric,
  UserPreferences,
  UpdateProfileRequest,
  LearningQuestionRequest,
  ChartDataPoint,
  SkillRadarData,
  ErrorCategoryInfo,
} from '../types';
import { getVisitorId } from '../hooks/useVisitTracker';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      withCredentials: true, // For cookie-based auth
    });

    // Request interceptor to add auth token
    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        // Identify this browser on every API call so a full ban applies everywhere.
        try {
          const visitorId = getVisitorId();
          if (config.headers && typeof config.headers.set === 'function') {
            config.headers.set('X-Visitor-Id', visitorId);
          } else {
            config.headers = { ...(config.headers || {}), 'X-Visitor-Id': visitorId } as unknown as typeof config.headers;
          }
        } catch {
          // tracking header is best-effort
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        const data = error.response?.data as { banned?: boolean; error?: string } | undefined;
        if (error.response?.status === 403 && data?.banned) {
          window.dispatchEvent(
            new CustomEvent('site:banned', {
              detail: data.error || 'تم حظر دخولك إلى هذا الموقع نهائياً من طرف الإدارة.',
            }),
          );
        }
        if (error.response?.status === 401) {
          // Token expired or invalid
          // The auth context will handle redirect
          window.dispatchEvent(new CustomEvent('auth:unauthorized'));
        }
        return Promise.reject(error);
      }
    );
  }

  // Auth endpoints
  async register(data: RegisterRequest): Promise<AuthResponse> {
    const response = await this.client.post<AuthResponse>('/auth/register', data);
    return response.data;
  }

  async login(data: LoginRequest): Promise<AuthResponse> {
    const response = await this.client.post<AuthResponse>('/auth/login', data);
    return response.data;
  }

  async logout(): Promise<void> {
    await this.client.post('/auth/logout');
  }

  async getCurrentUser(): Promise<{ user: User }> {
    const response = await this.client.get<{ user: User }>('/auth/me');
    return response.data;
  }

  async updateProfile(data: UpdateProfileRequest): Promise<{ user: User }> {
    const response = await this.client.patch<{ user: User }>('/auth/profile', data);
    return response.data;
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.client.post('/auth/change-password', { currentPassword, newPassword });
  }

  // Assignment endpoints
  async createAssignment(data: CreateAssignmentRequest, file?: File): Promise<{ assignment: { id: string; status: string; message: string } }> {
    const formData = new FormData();
    
    // Append all fields
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        if (typeof value === 'object') {
          formData.append(key, JSON.stringify(value));
        } else {
          formData.append(key, String(value));
        }
      }
    });
    
    if (file) {
      formData.append('file', file);
    }

    const response = await this.client.post<{ assignment: { id: string; status: string; message: string } }>(
      '/assignments',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  }

  async getAssignments(page = 1, limit = 10): Promise<{
    assignments: Assignment[];
    pagination: PaginatedResponse<Assignment>['pagination'];
  }> {
    const response = await this.client.get<{
      assignments: Assignment[];
      pagination: PaginatedResponse<Assignment>['pagination'];
    }>('/assignments', {
      params: { page, limit },
    });
    return response.data;
  }

  async getAssignment(id: string): Promise<{ assignment: Assignment & { correction?: Correction } }> {
    const response = await this.client.get<{ assignment: Assignment & { correction?: Correction } }>(`/assignments/${id}`);
    return response.data;
  }

  async previewOCR(file: File): Promise<{ text: string }> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await this.client.post<{ text: string }>('/assignments/ocr-preview', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  }

  async deleteAssignment(id: string): Promise<void> {
    await this.client.delete(`/assignments/${id}`);
  }

  async retryAssignment(id: string): Promise<{ assignment: { id: string; status: string; message: string } }> {
    const response = await this.client.post<{ assignment: { id: string; status: string; message: string } }>(
      `/assignments/${id}/retry`
    );
    return response.data;
  }

  // Correction endpoints
  async getCorrection(assignmentId: string): Promise<{ correction: Correction }> {
    const response = await this.client.get<{ correction: Correction }>(`/corrections/${assignmentId}`);
    return response.data;
  }

  async getErrorCategories(): Promise<{ categories: ErrorCategoryInfo[] }> {
    const response = await this.client.get<{ categories: ErrorCategoryInfo[] }>('/corrections/meta/error-categories');
    return response.data;
  }

  async askLearningQuestion(assignmentId: string, data: LearningQuestionRequest): Promise<{ conversation: LearningConversation }> {
    const response = await this.client.post<{ conversation: LearningConversation }>(
      `/corrections/${assignmentId}/learning`,
      data
    );
    return response.data;
  }

  async getLearningHistory(assignmentId: string): Promise<{ conversations: LearningConversation[] }> {
    const response = await this.client.get<{ conversations: LearningConversation[] }>(`/corrections/${assignmentId}/learning`);
    return response.data;
  }

  // Knowledge endpoints
  async getKnowledgeBase(params?: {
    category?: string;
    module?: number;
    stream?: string;
    search?: string;
  }): Promise<{ entries: KnowledgeEntry[] }> {
    const response = await this.client.get<{ entries: KnowledgeEntry[] }>('/knowledge', { params });
    return response.data;
  }

  async getKnowledgeEntry(id: string): Promise<{ entry: KnowledgeEntry }> {
    const response = await this.client.get<{ entry: KnowledgeEntry }>(`/knowledge/${id}`);
    return response.data;
  }

  async getCurriculumStructure(): Promise<{
    modules: KnowledgeEntry[];
    competencies: KnowledgeEntry[];
    formats: KnowledgeEntry[];
    rubrics: KnowledgeEntry[];
  }> {
    const response = await this.client.get('/knowledge/curriculum/structure');
    return response.data;
  }

  async getConceptsByModule(moduleNumber: number, stream?: string): Promise<{ concepts: KnowledgeEntry[] }> {
    const response = await this.client.get<{ concepts: KnowledgeEntry[] }>(
      `/knowledge/concepts/module/${moduleNumber}`,
      { params: { stream } }
    );
    return response.data;
  }

  async searchKnowledgeBase(query: string, stream?: string): Promise<{ entries: KnowledgeEntry[] }> {
    const response = await this.client.get<{ entries: KnowledgeEntry[] }>('/knowledge/search', {
      params: { q: query, stream },
    });
    return response.data;
  }

  // Settings endpoints
  async getSettings(): Promise<{ settings: UserPreferences & { gradingRubric: GradingRubric } }> {
    const response = await this.client.get<{ settings: UserPreferences & { gradingRubric: GradingRubric } }>('/settings');
    return response.data;
  }

  async updateSetting(key: string, value: unknown): Promise<{ key: string; value: unknown }> {
    const response = await this.client.patch<{ key: string; value: unknown }>(`/settings/${key}`, { value });
    return response.data;
  }

  async getGlobalDefaults(): Promise<{ settings: Record<string, unknown> }> {
    const response = await this.client.get<{ settings: Record<string, unknown> }>('/settings/global/defaults');
    return response.data;
  }

  // Progress/Statistics endpoints (to be implemented)
  async getProgress(): Promise<{ progress: StudentProgress[] }> {
    const response = await this.client.get<{ progress: StudentProgress[] }>('/progress');
    return response.data;
  }

  async getChartData(): Promise<{ data: ChartDataPoint[] }> {
    const response = await this.client.get<{ data: ChartDataPoint[] }>('/progress/chart');
    return response.data;
  }

  async getSkillRadar(): Promise<{ data: SkillRadarData[] }> {
    const response = await this.client.get<{ data: SkillRadarData[] }>('/progress/radar');
    return response.data;
  }
}

export const api = new ApiClient();
export default api;