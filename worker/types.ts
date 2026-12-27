export interface Env {
  GEMINI_API_KEY?: string;
  VAPI_API_KEY?: string;
  VAPI_ASSISTANT_ID?: string;
  ELEVENLABS_API_KEY?: string;
  ALLOWED_ORIGINS?: string;
  VOICE_SESSION: DurableObjectNamespace;
  ASSETS: Fetcher;
}
