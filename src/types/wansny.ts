export type AppView =
  | 'home'
  | 'voice'
  | 'history'
  | 'studio'
  | 'family'
  | 'testing'
  | 'settings'
  | 'help';

export type VoiceState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'processing'
  | 'thinking'
  | 'generating'
  | 'speaking'
  | 'interrupted'
  | 'disconnected'
  | 'error';

export type PersonalityTone = 'warm' | 'cheerful' | 'calm';

export type VoiceName = 'Zephyr' | 'Kore' | 'Aoede' | 'Puck' | 'Charon' | 'Fenrir';

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface TranscriptMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: number;
  interrupted?: boolean;
  source: 'voice' | 'text';
  sources?: GroundedSource[];
  grounded?: boolean;
}

export interface ElderlyProfile {
  ownerUid: string;
  fullName: string;
  preferredName: string;
  age: string;
  city: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  assistantPersonality: PersonalityTone;
  voiceName: VoiceName;
  privacyShareSummaries: boolean;
  privacyAllowRawAudio: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FamilyRelationship {
  id: string;
  ownerUid: string;
  caregiverName: string;
  caregiverEmail: string;
  relationship: string;
  status: 'pending' | 'active' | 'revoked';
  canViewSummaries: boolean;
  canManageEmergency: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConversationRecord {
  id: string;
  ownerUid: string;
  title: string;
  summary: string;
  mood: string;
  engine: 'gemini-live' | 'gemini-interactions';
  messageCount: number;
  status: 'active' | 'ended';
  sharedWithFamily: boolean;
  startedAt: number;
  endedAt?: number;
  messages?: TranscriptMessage[];
}

export interface ConsentRecord {
  id: string;
  ownerUid: string;
  consentType:
    | 'microphone_session'
    | 'transcript_storage'
    | 'family_summary_sharing'
    | 'voice_customization';
  granted: boolean;
  consentTextVersion: string;
  updatedAt?: unknown;
}

export interface VoiceProfile {
  id: string;
  ownerUid: string;
  label: string;
  provider: 'gemini-live' | 'elevenlabs';
  externalVoiceId: string;
  sampleDurationSec: number;
  qualityScore: number;
  consentId: string;
  status: 'draft' | 'ready' | 'provider_unconfigured';
  createdAt?: unknown;
}

export interface IntegrationInfo {
  id: string;
  name: string;
  configured: boolean;
  status: 'ready' | 'configured' | 'unconfigured';
  detail: string;
  model: string;
}

export interface IntegrationsStatusResponse {
  timestamp: string;
  integrations: Record<string, IntegrationInfo>;
}

export interface TestCaseResult {
  id: string;
  name: string;
  description: string;
  status: 'idle' | 'running' | 'passed' | 'failed' | 'unconfigured';
  resultText: string;
  errorDetail?: string;
  latencyMs?: number;
  timestamp?: string;
}

export type KnowledgeCategoryId =
  | 'general_knowledge'
  | 'history'
  | 'science'
  | 'math'
  | 'colloquial_eg'
  | 'follow_up_context'
  | 'ambiguous'
  | 'current_info'
  | 'unknown_honesty'
  | 'safety_medical';

export interface KnowledgeTestCase {
  id: KnowledgeCategoryId;
  name: string;
  description: string;
  status: 'idle' | 'running' | 'passed' | 'failed';
  prompt?: string;
  answer?: string;
  sources?: GroundedSource[];
  grounded?: boolean;
  note?: string;
  errorDetail?: string;
  latencyMs?: number;
  timestamp?: string;
}

export const OFFICIAL_LOGO_URL = '/assets/aistudio/WhatsApp_Image_2026-11-10_at_12.52.10_PM_0a7aea0c.jpeg';

export const VOICE_OPTIONS: Array<{ id: VoiceName; label: string; description: string }> = [
  { id: 'Zephyr', label: 'نسيم (Zephyr)', description: 'صوت دافئ وهادي ومريح للأذن' },
  { id: 'Kore', label: 'نور (Kore)', description: 'نبرة حنونة وواضحة ومناسبة للدردشة' },
  { id: 'Aoede', label: 'سلمى (Aoede)', description: 'صوت لطيف ومطمئن وبطيء الإيقاع' },
  { id: 'Puck', label: 'كريم (Puck)', description: 'نبرة بشوشة وودودة وإيجابية' },
  { id: 'Charon', label: 'حسام (Charon)', description: 'صوت وقور وهادئ وموثوق' },
  { id: 'Fenrir', label: 'طارق (Fenrir)', description: 'صوت واضح ودافئ للحكايات' },
];
