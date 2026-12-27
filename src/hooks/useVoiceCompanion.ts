import { useCallback, useEffect, useRef, useState } from 'react';
import {
  base64PCMToFloat32,
  computeRmsLevel,
  downsampleFloat32,
  floatTo16BitPCMBase64,
} from '../lib/audioUtils';
import type {
  GroundedSource,
  PersonalityTone,
  TranscriptMessage,
  VoiceName,
  VoiceState,
} from '../types/wansny';

interface UseVoiceCompanionOptions {
  userName: string;
  personality: PersonalityTone;
  voiceName: VoiceName;
  onSessionMessagesChange?: (messages: TranscriptMessage[]) => void;
}

export interface UseVoiceCompanionReturn {
  voiceState: VoiceState;
  statusMessage: string;
  errorMessage: string | null;
  isConnected: boolean;
  isMuted: boolean;
  inputLevel: number;
  outputLevel: number;
  latencyMs: number | null;
  engineLabel: string;
  messages: TranscriptMessage[];
  activeSessionId: string | null;
  startSession: () => Promise<void>;
  stopSession: () => void;
  toggleMute: () => void;
  sendTextTurn: (text: string) => Promise<void>;
  clearTranscript: () => void;
  interruptPlayback: () => void;
}

const STATE_MESSAGES: Record<VoiceState, string> = {
  idle: 'اضغط على زر الميكروفون واسألني أي حاجة',
  connecting: 'جاري فتح الاتصال الصوتي المباشر...',
  listening: 'أنا سامعك دلوقتي.. اسألني أي سؤال براحتك',
  processing: 'سمعتك، لحظة أفهم كلامك...',
  thinking: 'بفكر في أحسن رد ليك...',
  generating: 'بجهّز الرد بصوت ونسني...',
  speaking: 'ونسني بيتكلم معاك دلوقتي',
  interrupted: 'اتفضل، أنا وقفت عشان أسمعك',
  disconnected: 'تم إنهاء المكالمة الصوتية',
  error: 'حصل مشكلة في الاتصال الصوتي',
};

function makeId(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function sanitizeSources(raw: unknown): GroundedSource[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: GroundedSource[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const url = (item as { url?: unknown }).url;
    const title = (item as { title?: unknown }).title;
    if (typeof url !== 'string') continue;
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
      if (seen.has(parsed.href)) continue;
      seen.add(parsed.href);
      out.push({
        url: parsed.href,
        title: typeof title === 'string' && title.trim() ? title.trim() : parsed.hostname,
      });
    } catch {
      // ignore invalid URLs
    }
  }
  return out;
}

function resolveApiBaseUrl(): string {
  const configured = import.meta.env?.VITE_API_BASE_URL;
  if (typeof configured !== 'string' || !configured.trim()) return '';
  try {
    const parsed = new URL(configured.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // ignore invalid URL and fall back to same-origin
  }
  return '';
}

function resolveLiveWsUrl(params: URLSearchParams): string {
  const apiBase = resolveApiBaseUrl();
  if (apiBase) {
    const parsed = new URL(apiBase);
    const wsProtocol = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${wsProtocol}//${parsed.host}/api/live?${params.toString()}`;
  }
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${window.location.host}/api/live?${params.toString()}`;
}

export function useVoiceCompanion(options: UseVoiceCompanionOptions): UseVoiceCompanionReturn {
  const { userName, personality, voiceName, onSessionMessagesChange } = options;

  const [voiceState, setVoiceState] = useState<VoiceState>('idle');
  const [statusMessage, setStatusMessage] = useState<string>(STATE_MESSAGES.idle);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [inputLevel, setInputLevel] = useState(0);
  const [outputLevel, setOutputLevel] = useState(0);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [engineLabel, setEngineLabel] = useState<string>('Gemini Live API');
  const [messages, setMessages] = useState<TranscriptMessage[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  // Refs for real-time audio callbacks (avoids stale closures)
  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);
  const isMutedRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const stateRef = useRef<VoiceState>('idle');
  const currentUserMsgIdRef = useRef<string | null>(null);
  const currentAssistantMsgIdRef = useRef<string | null>(null);
  const messagesRef = useRef<TranscriptMessage[]>([]);
  const pingIntervalRef = useRef<number | null>(null);
  const fallbackAudioRef = useRef<HTMLAudioElement | null>(null);
  const outputDecayRef = useRef<number | null>(null);
  const interruptedTimerRef = useRef<number | null>(null);
  const connectTimeoutRef = useRef<number | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef<number>(0);
  const manualStopRef = useRef<boolean>(false);
  const fatalErrorRef = useRef<boolean>(false);
  const startSessionRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    messagesRef.current = messages;
    onSessionMessagesChange?.(messages);
  }, [messages, onSessionMessagesChange]);

  const setStateSynced = useCallback((next: VoiceState, customMsg?: string) => {
    stateRef.current = next;
    setVoiceState(next);
    setStatusMessage(customMsg || STATE_MESSAGES[next]);
  }, []);

  const stopQueuedPlayback = useCallback((markInterrupted = false) => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    });
    activeSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    if (fallbackAudioRef.current) {
      try {
        fallbackAudioRef.current.pause();
        fallbackAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      fallbackAudioRef.current = null;
    }
    isSpeakingRef.current = false;
    setOutputLevel(0);

    if (markInterrupted && currentAssistantMsgIdRef.current) {
      const targetId = currentAssistantMsgIdRef.current;
      setMessages((prev) =>
        prev.map((m) => (m.id === targetId ? { ...m, interrupted: true } : m))
      );
      currentAssistantMsgIdRef.current = null;
    }
  }, []);

  const pendingSourcesRef = useRef<GroundedSource[]>([]);

  const mergeSources = useCallback((existing: GroundedSource[] | undefined, incoming: GroundedSource[]) => {
    const map = new Map<string, GroundedSource>();
    for (const s of existing || []) map.set(s.url, s);
    for (const s of incoming) map.set(s.url, s);
    return Array.from(map.values());
  }, []);

  const attachSourcesToAssistant = useCallback(
    (incomingRaw: unknown) => {
      const clean = sanitizeSources(incomingRaw);
      if (clean.length === 0) return;

      const targetId = currentAssistantMsgIdRef.current;
      if (targetId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === targetId
              ? { ...m, sources: mergeSources(m.sources, clean), grounded: true }
              : m
          )
        );
        return;
      }

      // Hold sources briefly until the assistant message bubble is created for this turn
      pendingSourcesRef.current = mergeSources(pendingSourcesRef.current, clean);
    },
    [mergeSources]
  );

  const appendOrUpdateMessage = useCallback(
    (
      role: 'user' | 'assistant',
      chunkText: string,
      source: 'voice' | 'text' = 'voice',
      meta?: { sources?: GroundedSource[]; grounded?: boolean }
    ) => {
      const trimmed = chunkText;
      if (!trimmed) return;
      const activeRef = role === 'user' ? currentUserMsgIdRef : currentAssistantMsgIdRef;
      // Close the opposite speaker's active bubble so turns alternate cleanly
      if (role === 'user') {
        currentAssistantMsgIdRef.current = null;
      } else {
        currentUserMsgIdRef.current = null;
      }

      const incomingSources =
        role === 'assistant'
          ? mergeSources(pendingSourcesRef.current, sanitizeSources(meta?.sources))
          : [];
      if (role === 'assistant' && pendingSourcesRef.current.length > 0) {
        pendingSourcesRef.current = [];
      }

      setMessages((prev) => {
        if (activeRef.current) {
          return prev.map((m) =>
            m.id === activeRef.current
              ? {
                  ...m,
                  text: `${m.text}${trimmed}`,
                  ...(incomingSources.length > 0
                    ? {
                        sources: mergeSources(m.sources, incomingSources),
                        grounded: true,
                      }
                    : {}),
                }
              : m
          );
        }
        const id = makeId(role);
        activeRef.current = id;
        return [
          ...prev,
          {
            id,
            role,
            text: trimmed,
            timestamp: Date.now(),
            source,
            ...(incomingSources.length > 0
              ? { sources: incomingSources, grounded: true }
              : meta?.grounded
              ? { grounded: true }
              : {}),
          },
        ];
      });
    },
    [mergeSources]
  );

  const schedulePCM24kChunk = useCallback(
    (base64Data: string) => {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!outputCtxRef.current || outputCtxRef.current.state === 'closed') {
        outputCtxRef.current = new AudioCtx({ sampleRate: 24000 });
        nextStartTimeRef.current = outputCtxRef.current.currentTime;
      }
      const ctx = outputCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const samples = base64PCMToFloat32(base64Data);
      if (samples.length === 0) return;

      const rms = computeRmsLevel(samples);
      setOutputLevel(Math.max(0.18, rms));

      const buffer = ctx.createBuffer(1, samples.length, 24000);
      buffer.copyToChannel(samples, 0);

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);

      const startAt = Math.max(ctx.currentTime + 0.015, nextStartTimeRef.current);
      nextStartTimeRef.current = startAt + buffer.duration;

      activeSourcesRef.current.add(source);
      isSpeakingRef.current = true;
      if (stateRef.current !== 'speaking') {
        setStateSynced('speaking');
      }

      source.onended = () => {
        activeSourcesRef.current.delete(source);
        if (activeSourcesRef.current.size === 0) {
          isSpeakingRef.current = false;
          if (outputDecayRef.current) window.clearTimeout(outputDecayRef.current);
          outputDecayRef.current = window.setTimeout(() => {
            if (!isSpeakingRef.current) {
              setOutputLevel(0);
              if (wsRef.current?.readyState === WebSocket.OPEN && stateRef.current === 'speaking') {
                setStateSynced('listening');
              }
            }
          }, 180);
        }
      };

      source.start(startAt);
    },
    [setStateSynced]
  );

  const cleanupResources = useCallback(() => {
    if (pingIntervalRef.current) {
      window.clearInterval(pingIntervalRef.current);
      pingIntervalRef.current = null;
    }
    if (interruptedTimerRef.current) {
      window.clearTimeout(interruptedTimerRef.current);
      interruptedTimerRef.current = null;
    }
    if (outputDecayRef.current) {
      window.clearTimeout(outputDecayRef.current);
      outputDecayRef.current = null;
    }
    if (connectTimeoutRef.current) {
      window.clearTimeout(connectTimeoutRef.current);
      connectTimeoutRef.current = null;
    }
    if (reconnectTimerRef.current) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }

    stopQueuedPlayback(false);

    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
        processorRef.current.onaudioprocess = null;
      } catch {
        // ignore
      }
      processorRef.current = null;
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }

    if (inputCtxRef.current && inputCtxRef.current.state !== 'closed') {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current && outputCtxRef.current.state !== 'closed') {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'stop' }));
        }
        ws.close();
      } catch {
        // ignore
      }
    }

    currentUserMsgIdRef.current = null;
    currentAssistantMsgIdRef.current = null;
    pendingSourcesRef.current = [];
    setInputLevel(0);
    setOutputLevel(0);
    setIsConnected(false);
  }, [stopQueuedPlayback]);

  const stopSession = useCallback(() => {
    manualStopRef.current = true;
    reconnectAttemptRef.current = 0;
    fatalErrorRef.current = false;
    cleanupResources();
    setStateSynced('disconnected');
  }, [cleanupResources, setStateSynced]);

  const startSession = useCallback(async () => {
    manualStopRef.current = false;
    fatalErrorRef.current = false;
    cleanupResources();
    setErrorMessage(null);
    setStateSynced(
      'connecting',
      reconnectAttemptRef.current > 0
        ? `جاري إعادة الاتصال الصوتي (محاولة ${reconnectAttemptRef.current} من 3)...`
        : 'جاري طلب إذن الميكروفون وفتح الاتصال...'
    );

    // 1. Check real microphone availability
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = 'المتصفح لا يدعم الوصول للميكروفون مباشرة.';
      fatalErrorRef.current = true;
      setErrorMessage(msg);
      setStateSynced('error', msg);
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch (err) {
      fatalErrorRef.current = true;
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'تم رفض إذن الميكروفون. اسمح بالوصول من إعدادات المتصفح وجرّب تاني.'
          : 'تعذر تشغيل الميكروفون. تأكد من توصيل الميكروفون وحاول مرة أخرى.';
      setErrorMessage(msg);
      setStateSynced('error', msg);
      return;
    }

    // If the user ended the call while awaiting mic permission, release tracks immediately
    if (manualStopRef.current) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    micStreamRef.current = stream;
    setActiveSessionId((prev) => prev || makeId('conv'));

    // 2. Initialize Output AudioContext (24kHz) during user gesture
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const outputCtx = new AudioCtx({ sampleRate: 24000 });
    outputCtxRef.current = outputCtx;
    nextStartTimeRef.current = outputCtx.currentTime;
    if (outputCtx.state === 'suspended') {
      await outputCtx.resume().catch(() => {});
    }

    // 3. Open WebSocket bridge to server (/api/live) with handshake timeout
    const params = new URLSearchParams({
      userName: userName || '',
      personality,
      voice: voiceName,
    });
    const ws = new WebSocket(resolveLiveWsUrl(params));
    wsRef.current = ws;

    connectTimeoutRef.current = window.setTimeout(() => {
      if (wsRef.current === ws && ws.readyState === WebSocket.CONNECTING) {
        try {
          ws.close(4000, 'Connection timeout');
        } catch {
          // ignore
        }
        setErrorMessage('انتهت مهلة الاتصال بخادم الصوت. تأكد من تشغيل الخادم الصوتي وجرّب تاني.');
        setStateSynced('error', 'تعذر الوصول إلى خادم الصوت.');
      }
    }, 15000);

    ws.onopen = () => {
      if (connectTimeoutRef.current) {
        window.clearTimeout(connectTimeoutRef.current);
        connectTimeoutRef.current = null;
      }
      reconnectAttemptRef.current = 0;
      setIsConnected(true);
      // Measure real WebSocket RTT latency
      ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
      pingIntervalRef.current = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
        }
      }, 15000);

      // Start capturing real 16kHz PCM mic frames
      try {
        const inputCtx = new AudioCtx({ sampleRate: 16000 });
        inputCtxRef.current = inputCtx;
        if (inputCtx.state === 'suspended') {
          inputCtx.resume().catch(() => {});
        }
        const source = inputCtx.createMediaStreamSource(stream);
        sourceNodeRef.current = source;

        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        // Route through silent gain so mic audio isn't echoed to speakers
        const silentGain = inputCtx.createGain();
        silentGain.gain.value = 0;

        processor.onaudioprocess = (event) => {
          if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
          const rawData = event.inputBuffer.getChannelData(0);

          if (isMutedRef.current) {
            setInputLevel(0);
            return;
          }

          const level = computeRmsLevel(rawData);
          setInputLevel(level);

          const resampled = downsampleFloat32(rawData, inputCtx.sampleRate, 16000);
          const base64Pcm = floatTo16BitPCMBase64(resampled);
          wsRef.current.send(JSON.stringify({ type: 'audio', data: base64Pcm }));
        };

        source.connect(processor);
        processor.connect(silentGain);
        silentGain.connect(inputCtx.destination);
      } catch (err) {
        console.error('Audio capture init error:', err);
        setErrorMessage('تعذر تهيئة التقاط الصوت من الميكروفون.');
        setStateSynced('error');
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'pong' && typeof msg.ts === 'number') {
          setLatencyMs(Math.max(1, Date.now() - msg.ts));
          return;
        }
        if (msg.type === 'status') {
          if (msg.state === 'connecting') setStateSynced('connecting', msg.message);
          if (msg.state === 'searching') {
            setStateSynced('thinking', msg.message || 'بدورلك على أحدث معلومة موثوقة...');
          }
          return;
        }
        if (msg.type === 'sources' && Array.isArray(msg.sources)) {
          attachSourcesToAssistant(msg.sources);
          return;
        }
        if (msg.type === 'ready') {
          setEngineLabel(`Gemini Live (${msg.voiceName || voiceName})`);
          setStateSynced('listening', msg.message || STATE_MESSAGES.listening);
          return;
        }
        if (msg.type === 'input_transcript' && msg.text) {
          if (stateRef.current === 'listening') {
            setStateSynced('processing');
          }
          appendOrUpdateMessage('user', msg.text, 'voice');
          return;
        }
        if (msg.type === 'output_transcript' && msg.text) {
          if (!isSpeakingRef.current && stateRef.current !== 'speaking') {
            setStateSynced('generating');
          }
          appendOrUpdateMessage('assistant', msg.text, 'voice');
          return;
        }
        if (msg.type === 'audio' && msg.data) {
          schedulePCM24kChunk(msg.data);
          return;
        }
        if (msg.type === 'interrupted') {
          stopQueuedPlayback(true);
          setStateSynced('interrupted');
          if (interruptedTimerRef.current) window.clearTimeout(interruptedTimerRef.current);
          interruptedTimerRef.current = window.setTimeout(() => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              setStateSynced('listening');
            }
          }, 900);
          return;
        }
        if (msg.type === 'turn_complete') {
          currentUserMsgIdRef.current = null;
          currentAssistantMsgIdRef.current = null;
          pendingSourcesRef.current = [];
          if (!isSpeakingRef.current && wsRef.current?.readyState === WebSocket.OPEN) {
            setStateSynced('listening');
          }
          return;
        }
        if (msg.type === 'error') {
          if (msg.code === 'MISSING_API_KEY') {
            fatalErrorRef.current = true;
          }
          const text = msg.message || 'تعذر الاتصال بمحرك الصوت.';
          setErrorMessage(text);
          setStateSynced('error', text);
          return;
        }
        if (msg.type === 'closed') {
          cleanupResources();
          if (stateRef.current !== 'error') {
            setStateSynced('disconnected');
          }
        }
      } catch (err) {
        console.error('Failed to parse live message:', err);
      }
    };

    ws.onerror = () => {
      if (connectTimeoutRef.current) {
        window.clearTimeout(connectTimeoutRef.current);
        connectTimeoutRef.current = null;
      }
      if (!manualStopRef.current && reconnectAttemptRef.current >= 3) {
        setErrorMessage('انقطع الاتصال بالخادم الصوتي. تأكد من الإنترنت وتشغيل الخادم وجرّب تاني.');
        setStateSynced('error', 'انقطع الاتصال بالخادم الصوتي.');
      }
    };

    ws.onclose = (closeEvent) => {
      if (wsRef.current !== ws) return;
      const shouldRetry =
        !manualStopRef.current &&
        !fatalErrorRef.current &&
        closeEvent.code !== 1000 &&
        closeEvent.code !== 1008 &&
        reconnectAttemptRef.current < 3;

      cleanupResources();

      if (shouldRetry) {
        const nextAttempt = reconnectAttemptRef.current + 1;
        reconnectAttemptRef.current = nextAttempt;
        const delayMs = 1500 * Math.pow(2, nextAttempt - 1);
        setStateSynced(
          'connecting',
          `انقطع الاتصال مؤقتاً، جاري إعادة المحاولة (${nextAttempt} من 3)...`
        );
        reconnectTimerRef.current = window.setTimeout(() => {
          if (!manualStopRef.current) {
            startSessionRef.current?.();
          }
        }, delayMs);
        return;
      }

      reconnectAttemptRef.current = 0;
      if (closeEvent.code === 1008) {
        setErrorMessage('تم رفض اتصال الصوت من نطاق غير مُصرّح به (Origin).');
        setStateSynced('error', 'تم رفض اتصال الصوت من هذا النطاق.');
        return;
      }
      if (stateRef.current !== 'error' && stateRef.current !== 'idle') {
        if (!manualStopRef.current && closeEvent.code !== 1000) {
          setErrorMessage('انقطع الاتصال بالخادم الصوتي. تأكد من الإنترنت وتشغيل الخادم وجرّب تاني.');
          setStateSynced('error', 'انقطع الاتصال بالخادم الصوتي.');
        } else {
          setStateSynced('disconnected');
        }
      }
    };
  }, [
    appendOrUpdateMessage,
    attachSourcesToAssistant,
    cleanupResources,
    personality,
    schedulePCM24kChunk,
    setStateSynced,
    stopQueuedPlayback,
    userName,
    voiceName,
  ]);

  useEffect(() => {
    startSessionRef.current = startSession;
  }, [startSession]);

  // Mid-session live context update when name or tone changes
  useEffect(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'context_update',
          userName,
          personality,
        })
      );
    }
  }, [userName, personality]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (micStreamRef.current) {
        micStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = !next;
        });
      }
      if (next) setInputLevel(0);
      return next;
    });
  }, []);

  const interruptPlayback = useCallback(() => {
    stopQueuedPlayback(true);
    setStateSynced('interrupted');
    if (interruptedTimerRef.current) window.clearTimeout(interruptedTimerRef.current);
    interruptedTimerRef.current = window.setTimeout(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        setStateSynced('listening');
      } else {
        setStateSynced('idle');
      }
    }, 800);
  }, [setStateSynced, stopQueuedPlayback]);

  // Dynamic text turn (sends through active Live WS if open, else real Gemini chat + TTS!)
  const sendTextTurn = useCallback(
    async (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      setErrorMessage(null);

      // Interrupt any active playback
      stopQueuedPlayback(true);

      if (wsRef.current?.readyState === WebSocket.OPEN) {
        currentUserMsgIdRef.current = null;
        appendOrUpdateMessage('user', cleaned, 'text');
        currentUserMsgIdRef.current = null;
        setStateSynced('thinking');
        wsRef.current.send(JSON.stringify({ type: 'text', text: cleaned }));
        return;
      }

      // Single-turn real AI + real TTS fallback when Live mic session isn't open
      const historyPayload = messagesRef.current.slice(-16).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      currentUserMsgIdRef.current = null;
      appendOrUpdateMessage('user', cleaned, 'text');
      currentUserMsgIdRef.current = null;
      setStateSynced('thinking');

      const t0 = Date.now();
      try {
        const chatResp = await fetch(`${resolveApiBaseUrl()}/api/companion/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: cleaned,
            history: historyPayload,
            userName,
            personality,
          }),
        });
        const chatData = await chatResp.json();
        if (!chatResp.ok) {
          throw new Error(chatData.error || 'تعذر الحصول على رد.');
        }

        const replyText = chatData.reply || '';
        const sources = sanitizeSources(chatData.sources);
        setLatencyMs(chatData.latencyMs || Date.now() - t0);
        setEngineLabel(
          chatData.grounded
            ? 'Gemini Knowledge + بحث مباشر'
            : 'Gemini Interactions + TTS'
        );
        currentAssistantMsgIdRef.current = null;
        appendOrUpdateMessage('assistant', replyText, 'text', {
          sources,
          grounded: Boolean(chatData.grounded),
        });
        currentAssistantMsgIdRef.current = null;
        setStateSynced('generating', 'بجهّز صوت ونسني...');

        // Request real Arabic WAV audio playback
        const ttsResp = await fetch(`${resolveApiBaseUrl()}/api/companion/tts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: replyText, voice: voiceName }),
        });
        const ttsData = await ttsResp.json();
        if (!ttsResp.ok || !ttsData.audioBase64) {
          setStateSynced('idle', 'الرد النصي جاهز (تعذر تشغيل الصوت).');
          return;
        }

        const audio = new Audio(`data:${ttsData.mimeType || 'audio/wav'};base64,${ttsData.audioBase64}`);
        fallbackAudioRef.current = audio;
        setStateSynced('speaking');
        setOutputLevel(0.62);

        audio.onended = () => {
          fallbackAudioRef.current = null;
          setOutputLevel(0);
          setStateSynced('idle');
        };
        audio.onerror = () => {
          fallbackAudioRef.current = null;
          setOutputLevel(0);
          setStateSynced('idle');
        };

        await audio.play();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'حصل خطأ أثناء التواصل مع ونسني.';
        setErrorMessage(msg);
        setStateSynced('error', msg);
      }
    },
    [appendOrUpdateMessage, personality, setStateSynced, stopQueuedPlayback, userName, voiceName]
  );

  const clearTranscript = useCallback(() => {
    currentUserMsgIdRef.current = null;
    currentAssistantMsgIdRef.current = null;
    pendingSourcesRef.current = [];
    setMessages([]);
  }, []);

  useEffect(() => {
    return () => {
      cleanupResources();
    };
  }, [cleanupResources]);

  return {
    voiceState,
    statusMessage,
    errorMessage,
    isConnected,
    isMuted,
    inputLevel,
    outputLevel,
    latencyMs,
    engineLabel,
    messages,
    activeSessionId,
    startSession,
    stopSession,
    toggleMute,
    sendTextTurn,
    clearTranscript,
    interruptPlayback,
  };
}
