// Real PCM audio encoding/decoding utilities for Gemini Live API (16kHz in / 24kHz out)

export function floatTo16BitPCMBase64(input: Float32Array): string {
  const buffer = new ArrayBuffer(input.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < input.length; i++) {
    const s = Math.max(-1, Math.min(1, input[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function base64PCMToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const out = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return out;
}

export function downsampleFloat32(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate = 16000
): Float32Array {
  if (inputSampleRate === targetSampleRate) return input;
  const ratio = inputSampleRate / targetSampleRate;
  const newLength = Math.max(1, Math.floor(input.length / ratio));
  const result = new Float32Array(newLength);
  let offsetResult = 0;
  let offsetBuffer = 0;
  while (offsetResult < result.length) {
    const nextOffsetBuffer = Math.round((offsetResult + 1) * ratio);
    let accum = 0;
    let count = 0;
    for (let i = offsetBuffer; i < nextOffsetBuffer && i < input.length; i++) {
      accum += input[i];
      count++;
    }
    result[offsetResult] = count > 0 ? accum / count : 0;
    offsetResult++;
    offsetBuffer = nextOffsetBuffer;
  }
  return result;
}

export function computeRmsLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSq += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumSq / samples.length);
  // Normalize nicely to 0..1 for visualization
  return Math.min(1, rms * 3.8);
}

export interface AudioQualityReport {
  durationSec: number;
  sampleRate: number;
  channels: number;
  rmsDb: number;
  clippingPercent: number;
  qualityScore: number; // 0-100 computed from real signal measurements
  label: string;
  notes: string[];
}

export async function analyzeAudioQuality(fileOrBlob: Blob): Promise<AudioQualityReport> {
  const arrayBuffer = await fileOrBlob.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const channel = decoded.getChannelData(0);
    let sumSq = 0;
    let clipped = 0;
    for (let i = 0; i < channel.length; i++) {
      const v = channel[i];
      sumSq += v * v;
      if (Math.abs(v) >= 0.99) clipped++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, channel.length));
    const rmsDb = rms > 0.00001 ? 20 * Math.log10(rms) : -90;
    const clippingPercent = (clipped / Math.max(1, channel.length)) * 100;
    const durationSec = decoded.duration;

    const notes: string[] = [];
    let score = 100;

    if (durationSec < 5) {
      score -= 35;
      notes.push('العينة قصيرة جداً (يُفضّل تسجيل 10 ثوانٍ على الأقل).');
    } else if (durationSec < 10) {
      score -= 15;
      notes.push('مدة العينة مقبولة، وزيادة المدة إلى 15–30 ثانية تحسّن الجودة.');
    }

    if (rmsDb < -36) {
      score -= 30;
      notes.push('مستوى الصوت منخفض؛ قرّب الميكروفون وتحدث بصوت أوضح.');
    } else if (rmsDb > -6) {
      score -= 15;
      notes.push('مستوى الصوت مرتفع جداً وقد يسبب تشويشاً.');
    }

    if (clippingPercent > 1) {
      score -= 25;
      notes.push('يوجد تشبّع/تقطع في الصوت؛ يُنصح بخفض مستوى الإدخال.');
    }

    if (decoded.sampleRate < 16000) {
      score -= 15;
      notes.push('معدل أخذ العينات أقل من 16kHz.');
    }

    if (notes.length === 0) {
      notes.push('مستوى الصوت والمدة ومعدل العينة ممتازة للتحليل.');
    }

    const qualityScore = Math.max(10, Math.min(100, Math.round(score)));
    const label =
      qualityScore >= 80 ? 'ممتازة' : qualityScore >= 55 ? 'جيدة ومقبولة' : 'تحتاج تحسين';

    return {
      durationSec: Number(durationSec.toFixed(1)),
      sampleRate: decoded.sampleRate,
      channels: decoded.numberOfChannels,
      rmsDb: Number(rmsDb.toFixed(1)),
      clippingPercent: Number(clippingPercent.toFixed(2)),
      qualityScore,
      label,
      notes,
    };
  } finally {
    await ctx.close();
  }
}

export async function blobToBase64Data(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف الصوتي.'));
    reader.readAsDataURL(blob);
  });
}
