/**
 * TypeScript definitions for Chrome Built-in AI APIs
 * Based on: https://developer.chrome.com/docs/ai/built-in-apis
 */

// Availability states for AI capabilities
type AIAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

// ============================================
// Language Model (Prompt API)
// ============================================

interface LanguageModelParams {
  defaultTopK: number;
  maxTopK: number;
  defaultTemperature: number;
  maxTemperature: number;
}

interface LanguageModelExpectedIO {
  type: 'text' | 'image' | 'audio';
  languages?: string[];
}

interface LanguageModelAvailabilityOptions {
  expectedInputs?: LanguageModelExpectedIO[];
  expectedOutputs?: LanguageModelExpectedIO[];
}

interface LanguageModelInitialPrompt {
  role: 'system' | 'user' | 'assistant';
  content: string | LanguageModelContentPart[];
}

interface LanguageModelContentPart {
  type: 'text' | 'image' | 'audio';
  value: string | Blob | ImageData | HTMLImageElement | HTMLCanvasElement | HTMLVideoElement;
}

interface LanguageModelCreateOptions {
  temperature?: number;
  topK?: number;
  expectedInputs?: LanguageModelExpectedIO[];
  expectedOutputs?: LanguageModelExpectedIO[];
  initialPrompts?: LanguageModelInitialPrompt[];
  signal?: AbortSignal;
  monitor?: (monitor: AICreateMonitor) => void;
}

interface LanguageModelPromptOptions {
  responseConstraint?: object;
  signal?: AbortSignal;
}

interface LanguageModelSession {
  prompt(input: string | LanguageModelContentPart[], options?: LanguageModelPromptOptions): Promise<string>;
  promptStreaming(input: string | LanguageModelContentPart[], options?: LanguageModelPromptOptions): AsyncIterable<string>;
  append(prompts: LanguageModelInitialPrompt[]): Promise<void>;
  measureInputUsage(options?: { responseConstraint?: object }): Promise<number>;
  clone(options?: { signal?: AbortSignal }): Promise<LanguageModelSession>;
  destroy(): void;
  readonly inputUsage: number;
  readonly inputQuota: number;
}

interface LanguageModelAPI {
  availability(options?: LanguageModelAvailabilityOptions): Promise<AIAvailability>;
  params(): Promise<LanguageModelParams>;
  create(options?: LanguageModelCreateOptions): Promise<LanguageModelSession>;
}

// ============================================
// Summarizer API
// ============================================

type SummarizerType = 'key-points' | 'tl;dr' | 'teaser' | 'headline';
type SummarizerFormat = 'plain-text' | 'markdown';
type SummarizerLength = 'short' | 'medium' | 'long';

interface SummarizerAvailabilityOptions {
  type?: SummarizerType;
  format?: SummarizerFormat;
  length?: SummarizerLength;
  expectedInputLanguages?: string[];
  expectedContextLanguages?: string[];
  outputLanguage?: string;
}

interface SummarizerCreateOptions {
  type?: SummarizerType;
  format?: SummarizerFormat;
  length?: SummarizerLength;
  expectedInputLanguages?: string[];
  expectedContextLanguages?: string[];
  outputLanguage?: string;
  sharedContext?: string;
  signal?: AbortSignal;
  monitor?: (monitor: AICreateMonitor) => void;
}

interface SummarizerSummarizeOptions {
  context?: string;
  signal?: AbortSignal;
}

interface Summarizer {
  summarize(text: string, options?: SummarizerSummarizeOptions): Promise<string>;
  summarizeStreaming(text: string, options?: SummarizerSummarizeOptions): AsyncIterable<string>;
  destroy(): void;
  readonly type: SummarizerType;
  readonly format: SummarizerFormat;
  readonly length: SummarizerLength;
  readonly expectedInputLanguages: readonly string[];
  readonly expectedContextLanguages: readonly string[];
  readonly outputLanguage: string;
}

interface SummarizerAPI {
  availability(options?: SummarizerAvailabilityOptions): Promise<AIAvailability>;
  create(options?: SummarizerCreateOptions): Promise<Summarizer>;
}

// ============================================
// Translator API
// ============================================

interface TranslatorAvailabilityOptions {
  sourceLanguage: string;
  targetLanguage: string;
}

interface TranslatorCreateOptions {
  sourceLanguage: string;
  targetLanguage: string;
  signal?: AbortSignal;
  monitor?: (monitor: AICreateMonitor) => void;
}

interface TranslatorTranslateOptions {
  signal?: AbortSignal;
}

interface Translator {
  translate(text: string, options?: TranslatorTranslateOptions): Promise<string>;
  translateStreaming(text: string, options?: TranslatorTranslateOptions): AsyncIterable<string>;
  destroy(): void;
  readonly sourceLanguage: string;
  readonly targetLanguage: string;
}

interface TranslatorAPI {
  availability(options: TranslatorAvailabilityOptions): Promise<AIAvailability>;
  create(options: TranslatorCreateOptions): Promise<Translator>;
}

// ============================================
// Language Detector API
// ============================================

interface LanguageDetectorAvailabilityOptions {
  expectedInputLanguages?: string[];
}

interface LanguageDetectorCreateOptions {
  expectedInputLanguages?: string[];
  signal?: AbortSignal;
  monitor?: (monitor: AICreateMonitor) => void;
}

interface LanguageDetectionResult {
  detectedLanguage: string;
  confidence: number;
}

interface LanguageDetector {
  detect(text: string, options?: { signal?: AbortSignal }): Promise<LanguageDetectionResult[]>;
  destroy(): void;
  readonly expectedInputLanguages: readonly string[];
}

interface LanguageDetectorAPI {
  availability(options?: LanguageDetectorAvailabilityOptions): Promise<AIAvailability>;
  create(options?: LanguageDetectorCreateOptions): Promise<LanguageDetector>;
}

// ============================================
// Writer API
// ============================================

type WriterTone = 'formal' | 'neutral' | 'casual';
type WriterFormat = 'plain-text' | 'markdown';
type WriterLength = 'short' | 'medium' | 'long';

interface WriterAvailabilityOptions {
  tone?: WriterTone;
  format?: WriterFormat;
  length?: WriterLength;
  expectedInputLanguages?: string[];
  expectedContextLanguages?: string[];
  outputLanguage?: string;
}

interface WriterCreateOptions {
  tone?: WriterTone;
  format?: WriterFormat;
  length?: WriterLength;
  expectedInputLanguages?: string[];
  expectedContextLanguages?: string[];
  outputLanguage?: string;
  sharedContext?: string;
  signal?: AbortSignal;
  monitor?: (monitor: AICreateMonitor) => void;
}

interface WriterWriteOptions {
  context?: string;
  signal?: AbortSignal;
}

interface Writer {
  write(task: string, options?: WriterWriteOptions): Promise<string>;
  writeStreaming(task: string, options?: WriterWriteOptions): AsyncIterable<string>;
  destroy(): void;
  readonly tone: WriterTone;
  readonly format: WriterFormat;
  readonly length: WriterLength;
  readonly expectedInputLanguages: readonly string[];
  readonly expectedContextLanguages: readonly string[];
  readonly outputLanguage: string;
}

interface WriterAPI {
  availability(options?: WriterAvailabilityOptions): Promise<AIAvailability>;
  create(options?: WriterCreateOptions): Promise<Writer>;
}

// ============================================
// Rewriter API
// ============================================

type RewriterTone = 'as-is' | 'more-formal' | 'more-casual';
type RewriterFormat = 'as-is' | 'plain-text' | 'markdown';
type RewriterLength = 'as-is' | 'shorter' | 'longer';

interface RewriterAvailabilityOptions {
  tone?: RewriterTone;
  format?: RewriterFormat;
  length?: RewriterLength;
  expectedInputLanguages?: string[];
  expectedContextLanguages?: string[];
  outputLanguage?: string;
}

interface RewriterCreateOptions {
  tone?: RewriterTone;
  format?: RewriterFormat;
  length?: RewriterLength;
  expectedInputLanguages?: string[];
  expectedContextLanguages?: string[];
  outputLanguage?: string;
  sharedContext?: string;
  signal?: AbortSignal;
  monitor?: (monitor: AICreateMonitor) => void;
}

interface RewriterRewriteOptions {
  context?: string;
  signal?: AbortSignal;
}

interface Rewriter {
  rewrite(text: string, options?: RewriterRewriteOptions): Promise<string>;
  rewriteStreaming(text: string, options?: RewriterRewriteOptions): AsyncIterable<string>;
  destroy(): void;
  readonly tone: RewriterTone;
  readonly format: RewriterFormat;
  readonly length: RewriterLength;
  readonly expectedInputLanguages: readonly string[];
  readonly expectedContextLanguages: readonly string[];
  readonly outputLanguage: string;
}

interface RewriterAPI {
  availability(options?: RewriterAvailabilityOptions): Promise<AIAvailability>;
  create(options?: RewriterCreateOptions): Promise<Rewriter>;
}

// ============================================
// Common Types
// ============================================

interface AICreateMonitor extends EventTarget {
  ondownloadprogress: ((event: DownloadProgressEvent) => void) | null;
}

interface DownloadProgressEvent extends Event {
  loaded: number;
  total: number;
}

// ============================================
// Global Declarations
// ============================================

declare global {
  const LanguageModel: LanguageModelAPI;
  const Summarizer: SummarizerAPI;
  const Translator: TranslatorAPI;
  const LanguageDetector: LanguageDetectorAPI;
  const Writer: WriterAPI;
  const Rewriter: RewriterAPI;

  interface Window {
    LanguageModel?: LanguageModelAPI;
    Summarizer?: SummarizerAPI;
    Translator?: TranslatorAPI;
    LanguageDetector?: LanguageDetectorAPI;
    Writer?: WriterAPI;
    Rewriter?: RewriterAPI;
  }
}

export type {
  AIAvailability,
  LanguageModelAPI,
  LanguageModelSession,
  LanguageModelCreateOptions,
  LanguageModelInitialPrompt,
  SummarizerAPI,
  Summarizer,
  SummarizerCreateOptions,
  SummarizerType,
  SummarizerFormat,
  SummarizerLength,
  TranslatorAPI,
  Translator,
  TranslatorCreateOptions,
  LanguageDetectorAPI,
  LanguageDetector,
  LanguageDetectionResult,
  WriterAPI,
  Writer,
  WriterCreateOptions,
  WriterTone,
  WriterFormat,
  WriterLength,
  RewriterAPI,
  Rewriter,
  RewriterCreateOptions,
  RewriterTone,
  RewriterFormat,
  RewriterLength,
};
