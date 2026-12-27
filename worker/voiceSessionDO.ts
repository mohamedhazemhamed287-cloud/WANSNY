import { GoogleGenAI } from '@google/genai';
import {
  SEARCH_LIVE_KNOWLEDGE_WIRE_DECLARATION,
  buildEgyptianSystemInstruction,
  extractCitationSources,
  sanitizePersonalityParam,
  sanitizeVoiceParam,
  wsClientMessageSchema,
  type GroundedSource,
} from '../shared/wansnyCore.ts';
import type { Env } from './types.ts';

const GEMINI_LIVE_WS_URL =
  'https://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

const SETUP_TIMEOUT_MS = 15_000;
const MAX_PENDING_AUDIO_CHUNKS = 15;

const decoder = new TextDecoder();

function decodeWsMessageData(data: unknown): string | null {
  if (typeof data === 'string') return data;
  if (data instanceof ArrayBuffer) return decoder.decode(data);
  if (ArrayBuffer.isView(data)) {
    return decoder.decode(new Uint8Array(data.buffer, data.byteOffset, data.byteLength));
  }
  return null;
}

interface GeminiLiveWireMessage {
  setupComplete?: Record<string, unknown>;
  toolCall?: {
    functionCalls?: Array<{
      id?: string;
      name?: string;
      args?: Record<string, unknown>;
    }>;
  };
  serverContent?: {
    inputTranscription?: { text?: string };
    outputTranscription?: { text?: string };
    modelTurn?: {
      parts?: Array<{
        inlineData?: { data?: string; mimeType?: string };
        text?: string;
      }>;
    };
    interrupted?: boolean;
    turnComplete?: boolean;
  };
}

async function runGroundedSearch(
  apiKey: string,
  queryText: string
): Promise<{ answer: string; sources: GroundedSource[]; grounded: boolean }> {
  const ai = new GoogleGenAI({ apiKey });
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: `ابحث عن معلومات حديثة وموثوقة وأجب بإيجاز شديد وباللهجة المصرية الطبيعية عن السؤال التالي. لا تخترع أي معلومة غير موجودة في نتائج البحث:\n${queryText}`,
    tools: [{ type: 'google_search' }],
    generation_config: { thinking_level: 'low' },
    store: false,
  });

  const answer = (interaction.output_text || '').trim();
  const sources = extractCitationSources(interaction as Parameters<typeof extractCitationSources>[0]);
  return {
    answer,
    sources,
    grounded: sources.length > 0,
  };
}

/**
 * Durable Object hosting one bidirectional WANSNY voice session:
 *   Browser WebSocket <-> VoiceSessionDO <-> Gemini Live BidiGenerateContent WebSocket
 */
export class VoiceSessionDO {
  private readonly env: Env;

  constructor(_state: DurableObjectState, env: Env) {
    this.env = env;
  }

  async fetch(request: Request): Promise<Response> {
    const upgradeHeader = request.headers.get('Upgrade');
    if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
      return new Response(JSON.stringify({ error: 'Expected WebSocket upgrade.' }), {
        status: 426,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    const reqUrl = new URL(request.url);
    const userName = (reqUrl.searchParams.get('userName') || '').slice(0, 60);
    const personality = sanitizePersonalityParam(reqUrl.searchParams.get('personality'));
    const voiceName = sanitizeVoiceParam(reqUrl.searchParams.get('voice'));

    const pair = new WebSocketPair();
    const clientWs = pair[0];
    const serverWs = pair[1];
    serverWs.accept();

    const apiKey = (this.env.GEMINI_API_KEY || '').trim();
    const sendClient = (payload: Record<string, unknown>) => {
      try {
        if (serverWs.readyState === WebSocket.OPEN) {
          serverWs.send(JSON.stringify(payload));
        }
      } catch {
        // Ignore send errors on closing socket
      }
    };

    if (!apiKey) {
      sendClient({
        type: 'error',
        code: 'MISSING_API_KEY',
        message: 'مفتاح GEMINI_API_KEY غير متوفر على الخادم لبدء المحادثة الصوتية الفورية.',
      });
      serverWs.close(1011, 'Missing API key');
      return new Response(null, { status: 101, webSocket: clientWs });
    }

    // Start the bidirectional bridge asynchronously while returning 101 immediately
    this.startBridge({
      serverWs,
      apiKey,
      userName,
      personality,
      voiceName,
      sendClient,
    });

    return new Response(null, { status: 101, webSocket: clientWs });
  }

  private startBridge(params: {
    serverWs: WebSocket;
    apiKey: string;
    userName: string;
    personality: ReturnType<typeof sanitizePersonalityParam>;
    voiceName: ReturnType<typeof sanitizeVoiceParam>;
    sendClient: (payload: Record<string, unknown>) => void;
  }) {
    const { serverWs, apiKey, userName, personality, voiceName, sendClient } = params;

    let closed = false;
    let geminiReady = false;
    let geminiWs: WebSocket | null = null;
    let setupTimer: ReturnType<typeof setTimeout> | null = null;
    const pendingAudioQueue: string[] = [];

    const clearSetupTimer = () => {
      if (setupTimer !== null) {
        clearTimeout(setupTimer);
        setupTimer = null;
      }
    };

    const sendGemini = (payload: Record<string, unknown>) => {
      try {
        if (geminiWs && geminiWs.readyState === WebSocket.OPEN) {
          geminiWs.send(JSON.stringify(payload));
        }
      } catch {
        // Ignore send errors on closing socket
      }
    };

    const closeSocketSafely = (ws: WebSocket | null, code: number, reason: string) => {
      if (!ws) return;
      try {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close(code, reason.slice(0, 120));
        }
      } catch {
        // Ignore close errors
      }
    };

    const cleanup = (clientCode?: number, clientReason?: string) => {
      if (closed) return;
      closed = true;
      clearSetupTimer();
      pendingAudioQueue.length = 0;
      closeSocketSafely(geminiWs, 1000, 'Session ended');
      geminiWs = null;
      if (clientCode !== undefined) {
        closeSocketSafely(serverWs, clientCode, clientReason || 'Session closed');
      }
    };

    sendClient({
      type: 'status',
      state: 'connecting',
      message: 'جاري الاتصال بمحرك ونسني الصوتي...',
    });

    // Attach client listeners immediately so early pings/audio/stop are never lost
    serverWs.addEventListener('message', (event: MessageEvent) => {
      if (closed) return;
      try {
        const raw = decodeWsMessageData(event.data);
        if (!raw) return;
        const parsed = wsClientMessageSchema.safeParse(JSON.parse(raw));
        if (!parsed.success) return;
        const msg = parsed.data;

        if (msg.type === 'ping') {
          sendClient({ type: 'pong', ts: msg.ts ?? Date.now(), serverTs: Date.now() });
          return;
        }

        if (msg.type === 'stop') {
          cleanup(1000, 'Stopped by user');
          return;
        }

        if (msg.type === 'audio') {
          if (geminiReady && geminiWs) {
            sendGemini({
              realtimeInput: {
                audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
              },
            });
          } else if (pendingAudioQueue.length < MAX_PENDING_AUDIO_CHUNKS) {
            pendingAudioQueue.push(msg.data);
          }
          return;
        }

        if (msg.type === 'text' && geminiReady && geminiWs) {
          sendGemini({
            realtimeInput: { text: msg.text },
          });
          return;
        }

        if (msg.type === 'context_update' && geminiReady && geminiWs) {
          sendGemini({
            contextUpdate: {
              systemInstruction: {
                parts: [
                  {
                    text: buildEgyptianSystemInstruction({
                      userName: msg.userName,
                      personality: msg.personality,
                      voiceMode: true,
                    }),
                  },
                ],
              },
            },
          });
        }
      } catch (err) {
        console.error('Worker WS client message error:', err);
      }
    });

    serverWs.addEventListener('close', () => {
      cleanup();
    });

    serverWs.addEventListener('error', () => {
      cleanup();
    });

    // Establish outbound Gemini Live WebSocket using Cloudflare Workers fetch Upgrade
    const connectUpstream = async () => {
      setupTimer = setTimeout(() => {
        if (!closed && !geminiReady) {
          sendClient({
            type: 'error',
            code: 'CONNECT_TIMEOUT',
            message: 'انتهت مهلة الاتصال بمحرك الصوت الفوري. حاول مجدداً.',
          });
          cleanup(1011, 'Gemini setup timeout');
        }
      }, SETUP_TIMEOUT_MS);

      try {
        const upstreamUrl = `${GEMINI_LIVE_WS_URL}?key=${encodeURIComponent(apiKey)}`;
        const upstreamResp = await fetch(upstreamUrl, {
          headers: { Upgrade: 'websocket' },
        });

        const ws = upstreamResp.webSocket;
        if (upstreamResp.status !== 101 || !ws) {
          throw new Error(`Gemini Live upgrade failed (HTTP ${upstreamResp.status}).`);
        }

        if (closed) {
          ws.accept();
          closeSocketSafely(ws, 1000, 'Client disconnected early');
          return;
        }

        ws.accept();
        geminiWs = ws;

        ws.addEventListener('message', (event: MessageEvent) => {
          if (closed) return;
          void (async () => {
            try {
              const raw = decodeWsMessageData(event.data);
              if (!raw) return;
              const message = JSON.parse(raw) as GeminiLiveWireMessage;

              if (message.setupComplete && !geminiReady) {
                geminiReady = true;
                clearSetupTimer();
                sendClient({
                  type: 'ready',
                  engine: 'gemini-4-live',
                  voiceName,
                  message: 'أنا سامعك دلوقتي.. اسألني أي سؤال براحتك.',
                });

                while (pendingAudioQueue.length > 0) {
                  const chunk = pendingAudioQueue.shift();
                  if (chunk) {
                    sendGemini({
                      realtimeInput: {
                        audio: { data: chunk, mimeType: 'audio/pcm;rate=16000' },
                      },
                    });
                  }
                }
                return;
              }

              // Handle live web search tool calls inside voice sessions
              if (message.toolCall?.functionCalls?.length) {
                for (const call of message.toolCall.functionCalls) {
                  if (call.name === 'searchLiveKnowledge') {
                    const rawArgs = call.args || {};
                    const queryText =
                      typeof rawArgs.query === 'string' ? rawArgs.query.trim().slice(0, 300) : '';
                    if (!queryText) {
                      sendGemini({
                        toolResponse: {
                          functionResponses: [
                            {
                              id: call.id,
                              name: call.name,
                              response: { error: 'Empty search query.' },
                            },
                          ],
                        },
                      });
                      continue;
                    }

                    sendClient({
                      type: 'status',
                      state: 'searching',
                      message: 'بدورلك على أحدث معلومة موثوقة...',
                    });

                    try {
                      const searchRes = await runGroundedSearch(apiKey, queryText);
                      if (searchRes.sources.length > 0) {
                        sendClient({ type: 'sources', sources: searchRes.sources });
                      }
                      sendGemini({
                        toolResponse: {
                          functionResponses: [
                            {
                              id: call.id,
                              name: call.name,
                              response: {
                                answer: searchRes.answer,
                                grounded: searchRes.grounded,
                                sourcesCount: searchRes.sources.length,
                              },
                            },
                          ],
                        },
                      });
                    } catch (err) {
                      sendGemini({
                        toolResponse: {
                          functionResponses: [
                            {
                              id: call.id,
                              name: call.name,
                              response: {
                                error:
                                  err instanceof Error
                                    ? err.message
                                    : 'Live search unavailable right now.',
                              },
                            },
                          ],
                        },
                      });
                    }
                  }
                }
              }

              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                sendClient({ type: 'input_transcript', text: content.inputTranscription.text });
              }
              if (content?.outputTranscription?.text) {
                sendClient({ type: 'output_transcript', text: content.outputTranscription.text });
              }
              if (content?.modelTurn?.parts) {
                for (const part of content.modelTurn.parts) {
                  if (part.inlineData?.data) {
                    sendClient({
                      type: 'audio',
                      data: part.inlineData.data,
                      sampleRate: 24000,
                    });
                  }
                }
              }
              if (content?.interrupted) {
                sendClient({ type: 'interrupted' });
              }
              if (content?.turnComplete) {
                sendClient({ type: 'turn_complete' });
              }
            } catch (err) {
              console.error('Worker Gemini Live message parse error:', err);
            }
          })();
        });

        ws.addEventListener('error', () => {
          if (!closed) {
            sendClient({
              type: 'error',
              code: 'LIVE_ERROR',
              message: 'حدث خطأ في الاتصال بالمحرك الصوتي.',
            });
            cleanup(1011, 'Upstream voice error');
          }
        });

        ws.addEventListener('close', (event: CloseEvent) => {
          if (!closed) {
            sendClient({
              type: 'closed',
              code: event?.code || 1000,
              reason: event?.reason || 'تم إنهاء الجلسة الصوتية.',
            });
            cleanup(event?.code && event.code >= 1000 && event.code <= 4999 ? event.code : 1000, 'Upstream closed');
          }
        });

        // Send exact BidiGenerateContent setup payload matching @google/genai mldev wire schema
        sendGemini({
          setup: {
            model: 'models/gemini-4-live',
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: {
              parts: [
                {
                  text: buildEgyptianSystemInstruction({
                    userName,
                    personality,
                    voiceMode: true,
                  }),
                },
              ],
            },
            tools: [
              {
                functionDeclarations: [SEARCH_LIVE_KNOWLEDGE_WIRE_DECLARATION],
              },
            ],
          },
        });
      } catch (err) {
        console.error('Failed to open Gemini Live session from Worker DO:', err);
        if (!closed) {
          sendClient({
            type: 'error',
            code: 'CONNECT_FAILED',
            message:
              err instanceof Error
                ? err.message
                : 'تعذر فتح جلسة الصوت الفوري. تأكد من الاتصال وحاول مجدداً.',
          });
          cleanup(1011, 'Connect failed');
        }
      }
    };

    void connectUpstream();
  }
}
