/**
 * Audio Peaks Extraction & Playback Normalization Utility
 * Decodes binary audio data using reference WASM mpg123 and Web Audio API to produce
 * sample-accurate uncompressed WAV buffers (preserving natural silences and durations)
 * and high-resolution normalized amplitude peaks for waveforms.
 */

import { MPEGDecoder } from 'mpg123-decoder';

// In-memory cache for audio peaks keyed by attachment id + bins
const peaksCache = new Map<string, number[]>();

// In-memory cache for decoded AudioBuffer instances keyed by attachment ID
const audioBufferCache = new Map<string, AudioBuffer>();

// In-memory cache for normalized playable WAV Blobs
const playableWavCache = new Map<string, { blob: Blob; duration: number }>();

/**
 * Decodes MPEG/MP3 audio data using reference WebAssembly mpg123 engine.
 * Faithfully preserves speech pauses and silences without dropping/condensing DTX/VAD frames.
 */
async function decodeMpegWithMpg123(audioData: Uint8Array): Promise<{
  channelData: Float32Array[];
  sampleRate: number;
  samplesDecoded: number;
} | null> {
  if (!audioData || audioData.byteLength === 0) return null;
  try {
    const decoder = new MPEGDecoder();
    await decoder.ready;
    const result = decoder.decode(audioData);
    decoder.free();
    if (
      !result ||
      !result.channelData ||
      result.channelData.length === 0 ||
      result.samplesDecoded === 0
    ) {
      return null;
    }
    return {
      channelData: result.channelData,
      sampleRate: result.sampleRate,
      samplesDecoded: result.samplesDecoded,
    };
  } catch (err) {
    console.warn('mpg123-decoder decoding attempt failed, fallback to Web Audio:', err);
    return null;
  }
}

/**
 * Constructs an AudioBuffer from multichannel Float32Array PCM data.
 */
function channelDataToAudioBuffer(
  channelData: Float32Array[],
  sampleRate: number
): AudioBuffer | null {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      const audioCtx = new AudioContextClass();
      try {
        const audioBuffer = audioCtx.createBuffer(
          channelData.length,
          channelData[0].length,
          sampleRate
        );
        for (let ch = 0; ch < channelData.length; ch++) {
          audioBuffer.copyToChannel(channelData[ch], ch);
        }
        return audioBuffer;
      } finally {
        if (audioCtx.state !== 'closed') {
          audioCtx.close().catch(() => {});
        }
      }
    }
  } catch (e) {
    console.warn('Could not construct AudioBuffer from channel data:', e);
  }
  return null;
}

/**
 * Interleaves multichannel Float32Array PCM data into an uncompressed 16-bit linear PCM WAV Blob.
 */
export function pcmDataToWavBlob(channelData: Float32Array[], sampleRate: number): Blob {
  const numChannels = Math.min(2, Math.max(1, channelData.length));
  const numSamples = channelData[0].length;
  const format = 1; // 1 = PCM (Linear Quantization)
  const bitDepth = 16;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataByteLength = numSamples * blockAlign;
  const headerByteLength = 44;
  const totalByteLength = headerByteLength + dataByteLength;

  const arrayBuffer = new ArrayBuffer(totalByteLength);
  const view = new DataView(arrayBuffer);

  const writeAsciiString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // 1. RIFF Chunk Descriptor
  writeAsciiString(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true); // ChunkSize
  writeAsciiString(8, 'WAVE');

  // 2. fmt Sub-chunk
  writeAsciiString(12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for linear PCM)
  view.setUint16(20, format, true); // AudioFormat (1 = PCM)
  view.setUint16(22, numChannels, true); // NumChannels
  view.setUint32(24, sampleRate, true); // SampleRate
  view.setUint32(28, sampleRate * blockAlign, true); // ByteRate
  view.setUint16(32, blockAlign, true); // BlockAlign
  view.setUint16(34, bitDepth, true); // BitsPerSample

  // 3. data Sub-chunk
  writeAsciiString(36, 'data');
  view.setUint32(40, dataByteLength, true); // Subchunk2Size

  // 4. Interleave Float32 samples into 16-bit signed PCM integers
  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      let sample = channelData[ch][i];
      // Hard clamp to [-1.0, 1.0] to prevent integer overflow wrap-around distortion
      if (sample > 1.0) sample = 1.0;
      else if (sample < -1.0) sample = -1.0;

      const int16 = sample < 0 ? Math.round(sample * 0x8000) : Math.round(sample * 0x7fff);
      view.setInt16(offset, int16, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

/**
 * Checks if raw binary data or file metadata matches standard linear WAV format.
 */
export function isWavFormat(data: Uint8Array, filename?: string, mimeType?: string): boolean {
  if (mimeType && (mimeType === 'audio/wav' || mimeType === 'audio/x-wav' || mimeType === 'audio/wave')) {
    return true;
  }
  if (filename && filename.toLowerCase().endsWith('.wav')) {
    return true;
  }
  if (data && data.byteLength >= 12) {
    // Check 'RIFF' (bytes 0-3) and 'WAVE' (bytes 8-11)
    const isRiff =
      data[0] === 0x52 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x46;
    const isWave =
      data[8] === 0x57 && data[9] === 0x41 && data[10] === 0x56 && data[11] === 0x45;
    if (isRiff && isWave) {
      return true;
    }
  }
  return false;
}

/**
 * Encodes a decoded Web Audio AudioBuffer into a compliant, uncompressed 16-bit PCM WAV Blob.
 * Re-uses pcmDataToWavBlob for canonical single-source WAV encoding.
 */
export function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const channels: Float32Array[] = [];
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }
  return pcmDataToWavBlob(channels, buffer.sampleRate);
}

/**
 * Decodes raw binary audio data into an AudioBuffer with caching.
 * Prioritizes reference WebAssembly mpg123 decoder to prevent silence drops and timing drift,
 * with graceful fallback to browser Web Audio decodeAudioData.
 */
export async function getDecodedAudioBuffer(
  attachmentId: string,
  audioData: Uint8Array
): Promise<AudioBuffer | null> {
  if (audioBufferCache.has(attachmentId)) {
    return audioBufferCache.get(attachmentId)!;
  }

  if (!audioData || audioData.byteLength === 0) {
    return null;
  }

  // 1. Prioritize reference WebAssembly mpg123 engine for MPEG streams
  const mpegResult = await decodeMpegWithMpg123(audioData);
  if (mpegResult && mpegResult.channelData.length > 0 && mpegResult.samplesDecoded > 0) {
    const audioBuffer = channelDataToAudioBuffer(mpegResult.channelData, mpegResult.sampleRate);
    if (audioBuffer) {
      audioBufferCache.set(attachmentId, audioBuffer);
      // Pre-cache playable WAV
      const wavBlob = pcmDataToWavBlob(mpegResult.channelData, mpegResult.sampleRate);
      playableWavCache.set(attachmentId, {
        blob: wavBlob,
        duration: audioBuffer.duration,
      });
      return audioBuffer;
    }
  }

  // 2. Web Audio fallback for non-MPEG formats (e.g., OGG, AAC) or if WASM decoding fails
  try {
    // Clone array buffer because decodeAudioData detaches the buffer in some browser implementations
    const arrayBuffer = audioData.buffer.slice(
      audioData.byteOffset,
      audioData.byteOffset + audioData.byteLength
    );

    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) {
      return null;
    }

    const audioCtx = new AudioContextClass();
    let audioBuffer: AudioBuffer;

    try {
      audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    } finally {
      if (audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    }

    audioBufferCache.set(attachmentId, audioBuffer);
    return audioBuffer;
  } catch (err) {
    console.warn('Failed to decode audio binary data via Web Audio API:', err);
    return null;
  }
}

/**
 * Retrieves a sample-accurate, playable audio Blob.
 * If the input is already a WAV file, it is wrapped directly.
 * If the input is an MP3 or other format, it is transcoded to linear 16-bit PCM WAV
 * using reference mpg123 WebAssembly to eliminate Chromium DTX/VAD silence condensing.
 */
export async function getPlayableAudioBlob(
  attachmentId: string,
  audioData: Uint8Array,
  mimeType?: string,
  filename?: string
): Promise<{ blob: Blob; duration?: number }> {
  // If already WAV format, play original binary directly
  if (isWavFormat(audioData, filename, mimeType)) {
    return {
      blob: new Blob([audioData], { type: 'audio/wav' }),
    };
  }

  // Check cache for previously normalized WAV
  if (playableWavCache.has(attachmentId)) {
    return playableWavCache.get(attachmentId)!;
  }

  // 1. Attempt reference WebAssembly mpg123 decoding directly
  const mpegResult = await decodeMpegWithMpg123(audioData);
  if (mpegResult && mpegResult.channelData.length > 0 && mpegResult.samplesDecoded > 0) {
    const wavBlob = pcmDataToWavBlob(mpegResult.channelData, mpegResult.sampleRate);
    const duration = mpegResult.channelData[0].length / mpegResult.sampleRate;
    const result = { blob: wavBlob, duration };
    playableWavCache.set(attachmentId, result);

    // Also populate AudioBuffer cache for the waveform visualizer
    const audioBuffer = channelDataToAudioBuffer(mpegResult.channelData, mpegResult.sampleRate);
    if (audioBuffer) {
      audioBufferCache.set(attachmentId, audioBuffer);
    }
    return result;
  }

  // 2. Decode binary to raw PCM AudioBuffer via Web Audio fallback
  const audioBuffer = await getDecodedAudioBuffer(attachmentId, audioData);
  if (!audioBuffer) {
    // Fallback to original audio format if all decoding attempts fail
    return {
      blob: new Blob([audioData], { type: mimeType || 'audio/mpeg' }),
    };
  }

  const wavBlob = audioBufferToWavBlob(audioBuffer);
  const result = {
    blob: wavBlob,
    duration: audioBuffer.duration,
  };

  playableWavCache.set(attachmentId, result);
  return result;
}

/**
 * Clears cached audio data for a given attachment ID.
 */
export function clearAudioCacheForAttachment(attachmentId: string): void {
  peaksCache.delete(`${attachmentId}_800`);
  audioBufferCache.delete(attachmentId);
  playableWavCache.delete(attachmentId);
}

/**
 * Extracts high-density normalized peak amplitudes (0.02 to 1.0) from raw audio binary data.
 * @param attachmentId Unique ID for caching
 * @param audioData Uint8Array of the audio binary
 * @param bins Number of peak columns (default: 800 for high-resolution DAW envelope)
 * @returns Array of peak values between 0.02 and 1.0
 */
export async function getAudioPeaks(
  attachmentId: string,
  audioData: Uint8Array,
  bins: number = 800
): Promise<number[]> {
  const cacheKey = `${attachmentId}_${bins}`;
  if (peaksCache.has(cacheKey)) {
    return peaksCache.get(cacheKey)!;
  }

  if (!audioData || audioData.byteLength === 0) {
    return generateFallbackPeaks(bins);
  }

  try {
    const audioBuffer = await getDecodedAudioBuffer(attachmentId, audioData);
    if (!audioBuffer) {
      return generateFallbackPeaks(bins);
    }

    const channelData = audioBuffer.getChannelData(0);
    const totalSamples = channelData.length;
    const blockSize = Math.max(1, Math.floor(totalSamples / bins));
    const peaks: number[] = new Array(bins).fill(0.02);

    let maxPeak = 0.001;

    for (let i = 0; i < bins; i++) {
      const start = i * blockSize;
      const end = Math.min(start + blockSize, totalSamples);
      let sum = 0;
      let peak = 0;

      for (let j = start; j < end; j++) {
        const val = Math.abs(channelData[j]);
        if (val > peak) peak = val;
        sum += val * val;
      }

      // Blend peak and RMS with heavy peak weighting to capture razor-sharp transients and micro-spikes
      const rms = Math.sqrt(sum / Math.max(1, end - start));
      const combined = peak * 0.85 + rms * 0.15;
      peaks[i] = combined;
      if (combined > maxPeak) {
        maxPeak = combined;
      }
    }

    // Normalize peaks to dynamic 0.04 .. 1.0 scale with subtle gamma contrast
    const normalizedPeaks = peaks.map((p) => {
      const norm = p / Math.max(0.0001, maxPeak);
      // Power curve preserving high transient peaks while lifting subtle ambient background audio
      return Math.max(0.03, Math.min(1.0, Math.pow(norm, 0.82)));
    });

    peaksCache.set(cacheKey, normalizedPeaks);
    return normalizedPeaks;
  } catch (err) {
    console.warn('Failed to extract audio peaks, using generated high-res waveform preview:', err);
    const fallback = generateFallbackPeaks(bins);
    peaksCache.set(cacheKey, fallback);
    return fallback;
  }
}

/**
 * Generates an organic aesthetic high-resolution fallback waveform when decoding fails or during initial load
 */
export function generateFallbackPeaks(bins: number = 800): number[] {
  const result: number[] = [];
  for (let i = 0; i < bins; i++) {
    const t = i / bins;
    const wave1 = Math.sin(t * Math.PI * 12) * 0.28;
    const wave2 = Math.cos(t * Math.PI * 34) * 0.18;
    const wave3 = Math.sin(t * Math.PI * 68) * 0.12;
    const wave4 = Math.sin(t * Math.PI * 120) * 0.08;
    const base = 0.35 + wave1 + wave2 + wave3 + wave4;
    // Micro-jitter noise to mimic real audio transient spikes
    const pseudoNoise = (Math.sin(i * 997.13 + (i % 7) * 31.7) * 0.5 + 0.5) * 0.25;
    result.push(Math.max(0.04, Math.min(1.0, base + pseudoNoise)));
  }
  return result;
}

