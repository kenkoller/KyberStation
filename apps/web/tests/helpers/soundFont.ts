import { parseFileList, type FontSound } from '@kyberstation/sound';
import { useAudioFontStore } from '@/stores/audioFontStore';

export const wav = (path: string): File =>
  Object.defineProperties(new File(['x'], path.split('/').pop()!), {
    webkitRelativePath: { value: path, configurable: true },
    // jsdom's File has none.
    arrayBuffer: { value: async () => new ArrayBuffer(1) },
  });

/** A font of files and how many seconds they last. */
export function soundFont(seconds: Record<string, number>): FontSound[] {
  return parseFileList(Object.keys(seconds).map((name) => wav(`Test/${name}`))).files.map((file) => ({
    file,
    buffer: { duration: seconds[file.name], name: file.name } as unknown as AudioBuffer,
  }));
}

export function openFont(seconds: Record<string, number>, name = 'Test'): void {
  const sounds = soundFont(seconds);
  const manifest = parseFileList(Object.keys(seconds).map((file) => wav(`${name}/${file}`)));
  useAudioFontStore.getState().setFont(name, manifest, sounds, []);
}

/** Accepts any property read, call or assignment, like a Web Audio node would. */
function anyNode(): unknown {
  return new Proxy(function () {}, {
    get: (_t, key) => (key === Symbol.toPrimitive ? () => 1 : key === 'then' ? undefined : anyNode()),
    set: () => true,
    apply: () => anyNode(),
  });
}

export interface Played {
  file: string;
  at: number;
  loop: boolean;
  stopped: boolean;
}

/** An AudioContext that writes down which files were started. */
export function recordingContext(played: Played[]): new () => AudioContext {
  return class {
    sampleRate = 8000;
    currentTime = 0;
    state = 'running';
    destination = {};
    createBuffer = () => ({ duration: 1, getChannelData: () => new Float32Array(1) });
    decodeAudioData = async () => ({ duration: 1 });
    suspend = async () => {};
    resume = async () => {};
    close = async () => {};
    createGain = anyNode;
    createAnalyser = anyNode;
    createBiquadFilter = anyNode;
    createDynamicsCompressor = anyNode;
    createDelay = anyNode;
    createWaveShaper = anyNode;
    createConvolver = anyNode;
    createBufferSource = () => {
      let entry: Played | null = null;
      const source = {
        buffer: null as { name?: string } | null,
        loop: false,
        connect() {},
        disconnect() {},
        addEventListener() {},
        start: (at = 0) => {
          entry = { file: source.buffer?.name ?? '?', at, loop: source.loop, stopped: false };
          played.push(entry);
        },
        stop: () => {
          if (entry) entry.stopped = true;
        },
      };
      return source;
    };
  } as unknown as new () => AudioContext;
}
