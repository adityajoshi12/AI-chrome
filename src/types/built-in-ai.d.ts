// Built-in AI APIs (Chrome, Edge), typed from the WebML community group specs:
// prompt-api, translation-api, writing-assistance-apis, proofreader-api (index.bs IDL).

export {};

declare global {
  type Availability = 'unavailable' | 'downloadable' | 'downloading' | 'available';

  interface CreateMonitor extends EventTarget {
    addEventListener(type: 'downloadprogress', listener: (event: ProgressEvent) => void): void;
  }
  type CreateMonitorCallback = (monitor: CreateMonitor) => void;

  interface DestroyableModel {
    destroy(): void;
  }

  interface CreateBase {
    signal?: AbortSignal;
    monitor?: CreateMonitorCallback;
  }

  // ---------------------------------------------------------------- Prompt API
  type LanguageModelSamplingMode =
    | 'most-predictable' | 'predictable' | 'slightly-predictable' | 'balanced'
    | 'slightly-creative' | 'creative' | 'most-creative';
  type LanguageModelMessageRole = 'system' | 'user' | 'assistant';
  type LanguageModelMessageType = 'text' | 'image' | 'audio';

  interface LanguageModelExpected {
    type: LanguageModelMessageType;
    languages?: string[];
  }

  interface LanguageModelMessageContent {
    type: LanguageModelMessageType;
    value: ImageBitmapSource | AudioBuffer | BufferSource | string;
  }

  interface LanguageModelMessage {
    role: LanguageModelMessageRole;
    content: string | LanguageModelMessageContent[];
    prefix?: boolean;
  }

  type LanguageModelPrompt = string | LanguageModelMessage[];

  interface LanguageModelCreateCoreOptions {
    samplingMode?: LanguageModelSamplingMode;
    expectedInputs?: LanguageModelExpected[];
    expectedOutputs?: LanguageModelExpected[];
  }

  interface LanguageModelCreateOptions extends LanguageModelCreateCoreOptions, CreateBase {
    initialPrompts?: LanguageModelMessage[];
  }

  interface LanguageModelPromptOptions {
    responseConstraint?: object | RegExp;
    omitResponseConstraintInput?: boolean;
    signal?: AbortSignal;
  }

  interface LanguageModel extends EventTarget, DestroyableModel {
    prompt(input: LanguageModelPrompt, options?: LanguageModelPromptOptions): Promise<string>;
    promptStreaming(input: LanguageModelPrompt, options?: LanguageModelPromptOptions): ReadableStream<string>;
    append(input: LanguageModelPrompt, options?: { signal?: AbortSignal }): Promise<void>;
    measureContextUsage(input: LanguageModelPrompt, options?: LanguageModelPromptOptions): Promise<number>;
    clone(options?: { signal?: AbortSignal }): Promise<LanguageModel>;
    readonly contextUsage: number;
    readonly contextWindow: number;
    readonly samplingMode: LanguageModelSamplingMode | null | undefined;
    oncontextoverflow: ((event: Event) => void) | null;
    /** @deprecated Renamed to contextUsage; extension-only on the web. */
    readonly inputUsage?: number;
    /** @deprecated Renamed to contextWindow; extension-only on the web. */
    readonly inputQuota?: number;
  }

  interface LanguageModelStatic {
    create(options?: LanguageModelCreateOptions): Promise<LanguageModel>;
    availability(options?: LanguageModelCreateCoreOptions): Promise<Availability>;
  }

  // ---------------------------------------------------------------- Translator + Language Detector
  interface TranslatorCreateCoreOptions {
    sourceLanguage: string;
    targetLanguage: string;
  }

  interface Translator extends DestroyableModel {
    translate(input: string, options?: { signal?: AbortSignal }): Promise<string>;
    translateStreaming(input: string, options?: { signal?: AbortSignal }): ReadableStream<string>;
    measureInputUsage(input: string, options?: { signal?: AbortSignal }): Promise<number>;
    readonly sourceLanguage: string;
    readonly targetLanguage: string;
    readonly inputQuota: number;
  }

  interface TranslatorStatic {
    create(options: TranslatorCreateCoreOptions & CreateBase): Promise<Translator>;
    availability(options: TranslatorCreateCoreOptions): Promise<Availability>;
  }

  interface LanguageDetectionResult {
    detectedLanguage: string;
    confidence: number;
  }

  interface LanguageDetector extends DestroyableModel {
    detect(input: string, options?: { signal?: AbortSignal }): Promise<LanguageDetectionResult[]>;
    measureInputUsage(input: string, options?: { signal?: AbortSignal }): Promise<number>;
    readonly inputQuota: number;
  }

  interface LanguageDetectorStatic {
    create(options?: { expectedInputLanguages?: string[] } & CreateBase): Promise<LanguageDetector>;
    availability(options?: { expectedInputLanguages?: string[] }): Promise<Availability>;
  }

  // ---------------------------------------------------------------- Writing assistance
  type SummarizerType = 'tldr' | 'teaser' | 'key-points' | 'headline';
  type SummarizerLength = 'short' | 'medium' | 'long';
  type TextFormat = 'plain-text' | 'markdown';
  type PerformancePreference = 'auto' | 'speed' | 'capability';
  type WriterTone = 'formal' | 'neutral' | 'casual';
  type RewriterTone = 'as-is' | 'more-formal' | 'more-casual';
  type RewriterFormat = 'as-is' | TextFormat;
  type RewriterLength = 'as-is' | 'shorter' | 'longer';

  interface LanguageOptions {
    expectedInputLanguages?: string[];
    expectedContextLanguages?: string[];
    outputLanguage?: string;
  }

  interface SummarizerCreateCoreOptions extends LanguageOptions {
    type?: SummarizerType;
    format?: TextFormat;
    length?: SummarizerLength;
    preference?: PerformancePreference;
  }

  interface WriterCreateCoreOptions extends LanguageOptions {
    tone?: WriterTone;
    format?: TextFormat;
    length?: SummarizerLength;
  }

  interface RewriterCreateCoreOptions extends LanguageOptions {
    tone?: RewriterTone;
    format?: RewriterFormat;
    length?: RewriterLength;
  }

  interface TaskOptions {
    context?: string;
    signal?: AbortSignal;
  }

  interface WritingModel extends DestroyableModel {
    measureInputUsage(input: string, options?: TaskOptions): Promise<number>;
    readonly inputQuota: number;
  }

  interface Summarizer extends WritingModel {
    summarize(input: string, options?: TaskOptions): Promise<string>;
    summarizeStreaming(input: string, options?: TaskOptions): ReadableStream<string>;
  }

  interface Writer extends WritingModel {
    write(input: string, options?: TaskOptions): Promise<string>;
    writeStreaming(input: string, options?: TaskOptions): ReadableStream<string>;
  }

  interface Rewriter extends WritingModel {
    rewrite(input: string, options?: TaskOptions): Promise<string>;
    rewriteStreaming(input: string, options?: TaskOptions): ReadableStream<string>;
  }

  interface WritingStatic<Model, Core> {
    create(options?: Core & CreateBase & { sharedContext?: string }): Promise<Model>;
    availability(options?: Core): Promise<Availability>;
  }

  // ---------------------------------------------------------------- Proofreader
  type CorrectionType = 'spelling' | 'punctuation' | 'capitalization' | 'grammar';

  interface ProofreaderCreateCoreOptions {
    includeCorrectionTypes?: boolean;
    includeCorrectionExplanations?: boolean;
    expectedInputLanguages?: string[];
    correctionExplanationLanguage?: string;
  }

  interface ProofreadCorrection {
    startIndex: number;
    endIndex: number;
    correction: string;
    types?: CorrectionType[];
    explanation?: string;
  }

  interface Proofreader extends DestroyableModel {
    proofread(input: string, options?: { signal?: AbortSignal }): Promise<{ correctedInput: string; corrections: ProofreadCorrection[] }>;
  }

  interface ProofreaderStatic {
    create(options?: ProofreaderCreateCoreOptions & CreateBase): Promise<Proofreader>;
    availability(options?: ProofreaderCreateCoreOptions): Promise<Availability>;
  }

  interface Window {
    LanguageModel?: LanguageModelStatic;
    Translator?: TranslatorStatic;
    LanguageDetector?: LanguageDetectorStatic;
    Summarizer?: WritingStatic<Summarizer, SummarizerCreateCoreOptions>;
    Writer?: WritingStatic<Writer, WriterCreateCoreOptions>;
    Rewriter?: WritingStatic<Rewriter, RewriterCreateCoreOptions>;
    Proofreader?: ProofreaderStatic;
  }
}
