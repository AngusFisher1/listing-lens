export type ExtractSource =
  | 'linkedin'
  | 'greenhouse'
  | 'lever'
  | 'ashby'
  | 'workday'
  | 'indeed'
  | 'generic';

export interface ExtractedListing {
  url: string;
  source: ExtractSource;
  title: string | null;
  company: string | null;
  location: string | null;
  descriptionText: string;
  extractedAt: string;
}

export interface FitRequirement {
  requirement: string;
  /** 'required' = must-have; 'preferred' = nice-to-have */
  priority: 'required' | 'preferred';
  /**
   * strong_match  – resume clearly shows this
   * resume_gap    – plausible given background, but resume doesn't show it
   * experience_gap – genuinely don't have it
   */
  status: 'strong_match' | 'resume_gap' | 'experience_gap';
  evidence: string;
}

export interface FitAnalysis {
  role_title: string;
  company: string;
  location: string | null;
  work_arrangement: 'remote' | 'hybrid' | 'onsite' | 'unknown';
  compensation: string | null;
  seniority: string;
  fit_score: number;
  recommendation: 'apply' | 'stretch' | 'skip';
  summary: string;
  requirements: FitRequirement[];
  overclaim_risks: string[];
  tailoring_moves: string[];
  red_flags: string[];
  questions_to_ask: string[];
  /** v2+ only */
  yearsRequired?: number | null;
  /** v2+ only */
  hardGates?: string[];
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface SavedSession {
  id: string; // normalized URL
  listing: ExtractedListing;
  analysis: FitAnalysis;
  analysisToolUseId?: string;
  /** Missing on sessions saved before prompt versioning; treat as 'v1'. */
  promptVersion?: string;
  chatHistory: ChatMessage[];
  savedAt: string;
}

export interface AppSettings {
  apiKey: string;
  model: string;
  maxTokensChat: number;
  maxTokensAnalysis: number;
  resume: string;
  customInstructions: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  apiKey: '',
  model: 'claude-sonnet-5-5',
  maxTokensChat: 2048,
  maxTokensAnalysis: 4096,
  resume: '',
  customInstructions: '',
}

// Column order for TSV/CSV export — change this to reorder columns.
export const EXPORT_COLUMNS = [
  'date',
  'company',
  'role',
  'location',
  'work_arrangement',
  'compensation',
  'fit_score',
  'recommendation',
  'url',
  'summary',
] as const

export type ExportColumn = (typeof EXPORT_COLUMNS)[number]
