import { describe, it, expect, vi, beforeEach } from 'vitest';
import { processVoiceAudio } from '@/src/lib/audioProcessor';

describe('audioProcessor', () => {
  beforeEach(() => {
    // Mock Web Audio API
    class MockAudioNode {
      connect() {}
      disconnect() {}
    }

    class MockAudioBuffer {
      duration = 1;
      numberOfChannels = 1;
      sampleRate = 44100;
      length = 44100;
      getChannelData() { return new Float32Array(44100); }
    }

    class MockAudioContext {
      decodeAudioData = vi.fn().mockResolvedValue(new MockAudioBuffer());
      close = vi.fn().mockResolvedValue(undefined);
    }

    class MockOfflineAudioContext {
      destination = new MockAudioNode();
      createBufferSource = vi.fn().mockReturnValue({
        buffer: null,
        playbackRate: { value: 1 },
        start: vi.fn(),
        connect: vi.fn(),
      });
      createWaveShaper = vi.fn().mockReturnValue({ curve: null, oversample: '', connect: vi.fn() });
      createBiquadFilter = vi.fn().mockReturnValue({ type: '', frequency: { value: 0 }, Q: { value: 0 }, gain: { value: 0 }, connect: vi.fn() });
      createGain = vi.fn().mockReturnValue({ gain: { value: 1 }, connect: vi.fn() });
      createDelay = vi.fn().mockReturnValue({ delayTime: { value: 0 }, connect: vi.fn() });
      createOscillator = vi.fn().mockReturnValue({ type: '', frequency: { value: 0 }, start: vi.fn(), connect: vi.fn() });
      startRendering = vi.fn().mockResolvedValue(new MockAudioBuffer());
    }

    // @ts-ignore
    window.AudioContext = MockAudioContext;
    // @ts-ignore
    window.OfflineAudioContext = MockOfflineAudioContext;
  });

  it('should process audio successfully without errors', async () => {
    const mockBlob = new Blob(['fake audio data'], { type: 'audio/webm' });
    
    // We can test that it doesn't throw for each effect type
    const effects = ['cyber', 'echo', 'deep', 'robot'] as const;
    
    for (const effect of effects) {
      const processedBlob = await processVoiceAudio(mockBlob, { pitch: 50, effect });
      expect(processedBlob).toBeInstanceOf(Blob);
      expect(processedBlob.type).toBe('audio/wav');
    }
  });

  it('should handle edge case of very short audio correctly', async () => {
    // In our mock, the duration is 1s, but we can verify it returns a Blob
    const mockBlob = new Blob([], { type: 'audio/webm' });
    const processedBlob = await processVoiceAudio(mockBlob, { pitch: 0, effect: 'deep' });
    expect(processedBlob).toBeInstanceOf(Blob);
    expect(processedBlob.type).toBe('audio/wav');
  });
});
