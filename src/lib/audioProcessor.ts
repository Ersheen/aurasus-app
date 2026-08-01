/**
 * Offline audio processing for voice masking effects.
 * Takes a recorded audio Blob and applies pitch shift + distortion filters
 * using the Web Audio API's OfflineAudioContext.
 */

export type DistortionEffect = "cyber" | "echo" | "deep" | "robot";

interface ProcessOptions {
  /** Pitch shift percentage: 0 = very low pitch, 50 = normal, 100 = very high */
  pitch: number;
  /** Distortion filter type */
  effect: DistortionEffect;
}

/**
 * Decode audio blob into an AudioBuffer.
 */
async function decodeAudioBlob(blob: Blob): Promise<AudioBuffer> {
  const arrayBuffer = await blob.arrayBuffer();
  const audioContext = new AudioContext();
  const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
  await audioContext.close();
  return audioBuffer;
}

/**
 * Create a distortion curve for the WaveShaperNode.
 * Amount controls intensity: higher = more distortion.
 */
function makeDistortionCurve(amount: number): Float32Array {
  const samples = 44100;
  const curve = new Float32Array(samples);
  const deg = Math.PI / 180;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] =
      ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

/**
 * Process an audio Blob with voice masking effects.
 * Returns a new WAV Blob with the effects applied.
 */
export async function processVoiceAudio(
  blob: Blob,
  options: ProcessOptions
): Promise<Blob> {
  const { pitch, effect } = options;

  // Decode original audio
  const sourceBuffer = await decodeAudioBlob(blob);

  // Calculate playback rate from pitch (0-100 slider)
  // 0% = 0.5x (very low/slow), 50% = 1.0x (normal), 100% = 2.0x (very high/fast)
  const playbackRate = 0.5 + (pitch / 100) * 1.5;

  // Calculate output duration accounting for playback rate change
  const outputDuration = sourceBuffer.duration / playbackRate;

  // Create offline context for processing
  const offlineCtx = new OfflineAudioContext(
    sourceBuffer.numberOfChannels,
    Math.ceil(outputDuration * sourceBuffer.sampleRate),
    sourceBuffer.sampleRate
  );

  // Source node with pitch/speed adjustment
  const source = offlineCtx.createBufferSource();
  source.buffer = sourceBuffer;
  source.playbackRate.value = playbackRate;

  // Build the effect chain based on selected effect
  let lastNode: AudioNode = source;

  if (effect === "cyber") {
    // Cyber: Robotic distortion + high-pass filter
    const distortion = offlineCtx.createWaveShaper();
    distortion.curve = makeDistortionCurve(50) as any;
    distortion.oversample = "4x";

    const highpass = offlineCtx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = 800;
    highpass.Q.value = 2;

    // Add a slight resonance peak for "digital" feel
    const peak = offlineCtx.createBiquadFilter();
    peak.type = "peaking";
    peak.frequency.value = 2500;
    peak.gain.value = 6;
    peak.Q.value = 3;

    lastNode.connect(distortion);
    distortion.connect(highpass);
    highpass.connect(peak);
    lastNode = peak;
  } else if (effect === "echo") {
    // Echo: Delay with feedback for a spacey/reverb feel
    const delay = offlineCtx.createDelay(1.0);
    delay.delayTime.value = 0.15;

    const feedback = offlineCtx.createGain();
    feedback.gain.value = 0.4;

    const wetGain = offlineCtx.createGain();
    wetGain.gain.value = 0.5;

    const dryGain = offlineCtx.createGain();
    dryGain.gain.value = 0.7;

    const merger = offlineCtx.createGain();

    // Dry path
    lastNode.connect(dryGain);
    dryGain.connect(merger);

    // Wet path with feedback loop
    lastNode.connect(delay);
    delay.connect(feedback);
    feedback.connect(delay); // feedback loop
    delay.connect(wetGain);
    wetGain.connect(merger);

    lastNode = merger;
  } else if (effect === "deep") {
    // Deep: Low-pass filter + bass boost for a deep, rumbling voice
    const lowpass = offlineCtx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 1200;
    lowpass.Q.value = 1;

    const bassBoost = offlineCtx.createBiquadFilter();
    bassBoost.type = "lowshelf";
    bassBoost.frequency.value = 300;
    bassBoost.gain.value = 8;

    // Subtle distortion for warmth
    const distortion = offlineCtx.createWaveShaper();
    distortion.curve = makeDistortionCurve(10) as any;
    distortion.oversample = "2x";

    lastNode.connect(lowpass);
    lowpass.connect(bassBoost);
    bassBoost.connect(distortion);
    lastNode = distortion;
  } else if (effect === "robot") {
    // Robot: Ring Modulation (Dalek/Cylon style) for metallic vocal effect
    const ringMod = offlineCtx.createGain();
    ringMod.gain.value = 0; // base gain 0

    const osc = offlineCtx.createOscillator();
    osc.type = "square"; // square or sawtooth yields harsher robotic tones
    osc.frequency.value = 50; // 50Hz robotic hum
    osc.start(0);

    // Modulate the ringMod gain with the oscillator
    osc.connect(ringMod.gain);

    // Bandpass filter to remove muddy lows and harsh highs, typical of a radio/robot
    const bandpass = offlineCtx.createBiquadFilter();
    bandpass.type = "bandpass";
    bandpass.frequency.value = 1200;
    bandpass.Q.value = 1.2;

    const distortion = offlineCtx.createWaveShaper();
    distortion.curve = makeDistortionCurve(60) as any;
    
    // Mix dry and wet so speech remains intelligible
    const dryGain = offlineCtx.createGain();
    dryGain.gain.value = 0.4; // lower dry signal so robot dominates

    const wetGain = offlineCtx.createGain();
    wetGain.gain.value = 1.5; // boost the ring modulated signal

    const merger = offlineCtx.createGain();

    lastNode.connect(dryGain);
    dryGain.connect(merger);

    lastNode.connect(bandpass);
    bandpass.connect(distortion);
    distortion.connect(ringMod);
    ringMod.connect(wetGain);
    wetGain.connect(merger);

    lastNode = merger;
  }

  // Final gain normalization
  const outputGain = offlineCtx.createGain();
  outputGain.gain.value = 0.9;
  lastNode.connect(outputGain);
  outputGain.connect(offlineCtx.destination);

  // Render
  source.start(0);
  const renderedBuffer = await offlineCtx.startRendering();

  // Encode to WAV
  return audioBufferToWavBlob(renderedBuffer);
}

/**
 * Convert an AudioBuffer to a WAV Blob.
 */
function audioBufferToWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitsPerSample = 16;

  // Interleave channels
  const length = buffer.length * numChannels;
  const interleaved = new Float32Array(length);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < buffer.length; i++) {
      interleaved[i * numChannels + channel] = channelData[i];
    }
  }

  // Create WAV header
  const dataLength = length * (bitsPerSample / 8);
  const headerLength = 44;
  const totalLength = headerLength + dataLength;
  const arrayBuffer = new ArrayBuffer(totalLength);
  const view = new DataView(arrayBuffer);

  // RIFF header
  writeString(view, 0, "RIFF");
  view.setUint32(4, totalLength - 8, true);
  writeString(view, 8, "WAVE");

  // fmt chunk
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true); // chunk size
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * (bitsPerSample / 8), true);
  view.setUint16(32, numChannels * (bitsPerSample / 8), true);
  view.setUint16(34, bitsPerSample, true);

  // data chunk
  writeString(view, 36, "data");
  view.setUint32(40, dataLength, true);

  // Write PCM samples
  let offset = 44;
  for (let i = 0; i < length; i++) {
    const sample = Math.max(-1, Math.min(1, interleaved[i]));
    const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    view.setInt16(offset, intSample, true);
    offset += 2;
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}
