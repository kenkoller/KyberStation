'use client';

import { useRef, useState } from 'react';
import { splitFonts } from '@kyberstation/sound';
import { loadFont } from '@/lib/audioEngineSingleton';
import { droppedFiles } from '@/lib/droppedFiles';
import { useAudioFontStore } from '@/stores/audioFontStore';
import { useAudioMuteStore } from '@/stores/audioMuteStore';

type Font = ReturnType<typeof splitFonts>[number];

const button = 'min-h-[32px] rounded-interactive border px-3 text-ui-sm transition-colors';

/** Opens a sound font from the user's computer, and turns the sound on. */
export function FontChooser({ onOpened }: { onOpened?: () => void }) {
  const isLoading = useAudioFontStore((s) => s.isLoading);
  const progress = Math.round(useAudioFontStore((s) => s.loadProgress) * 100);
  const [several, setSeveral] = useState<Font[]>([]);
  const [problem, setProblem] = useState('');
  const folder = useRef<HTMLInputElement>(null);
  const files = useRef<HTMLInputElement>(null);

  const open = async (font: Font) => {
    setSeveral([]);
    if (!(await loadFont(font.files))) {
      setProblem('This browser can’t play the sounds. Try Chrome, Edge, Firefox or Safari.');
      return;
    }
    useAudioMuteStore.getState().setMuted(false);
    onOpened?.();
  };

  const choose = (picked: Iterable<File>) => {
    setProblem('');
    const fonts = splitFonts(picked);
    if (fonts.length === 0) setProblem('No sound font in there. Look for a folder with files like hum.wav, clsh01.wav and swingl01.wav.');
    else if (fonts.length === 1) void open(fonts[0]);
    else setSeveral(fonts);
  };
  const take = (input: HTMLInputElement) => {
    // Nothing picked means the user closed the window.
    if (input.files?.length) choose(input.files);
    input.value = '';
  };

  if (isLoading) {
    return (
      <div className="space-y-2 text-ui-sm text-text-secondary">
        <p>Opening the sounds…</p>
        <div
          role="progressbar"
          aria-label="Opening the sounds"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 overflow-hidden rounded-full bg-bg-deep"
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
        </div>
      </div>
    );
  }

  if (several.length > 0) {
    return (
      <div className="space-y-2">
        <h4 className="text-ui-sm font-semibold text-text-primary">Which one do you want to hear?</h4>
        <ul className="max-h-60 space-y-1 overflow-y-auto">
          {several.map((font) => (
            <li key={font.files[0].webkitRelativePath}>
              <button
                type="button"
                onClick={() => void open(font)}
                className={`${button} w-full border-border-subtle text-left text-text-primary hover:border-accent`}
              >
                {font.name}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setSeveral([])} className="min-h-[24px] text-ui-sm text-text-secondary underline">
          Choose another folder
        </button>
      </div>
    );
  }

  return (
    <div
      className="space-y-2 rounded-panel border-2 border-dashed border-border-subtle p-3"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void droppedFiles(e.dataTransfer).then(choose, () => setProblem('That could not be read. Use the button instead.'));
      }}
    >
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => folder.current?.click()}
          className={`${button} border-transparent bg-accent font-semibold text-bg-deep hover:bg-accent/90`}
        >
          Choose a font folder
        </button>
        <button
          type="button"
          onClick={() => files.current?.click()}
          title="For phones and browsers that can’t open a folder. Mark all .wav files of one font."
          className={`${button} border-border-subtle text-text-secondary hover:text-text-primary`}
        >
          Or pick its files
        </button>
      </div>
      <p className="text-ui-xs text-text-secondary">
        <span className="hidden tablet:inline desktop:inline">You can also drop the folder here. </span>The files stay on this device.
      </p>
      <p role="alert" className="text-ui-sm text-text-primary empty:hidden">{problem}</p>
      <input
        ref={folder}
        type="file"
        // @ts-expect-error every browser has it, React's types don't
        webkitdirectory=""
        multiple
        hidden
        aria-label="Sound font folder"
        onChange={(e) => take(e.target)}
      />
      <input ref={files} type="file" accept=".wav,audio/wav" multiple hidden aria-label="Sound files" onChange={(e) => take(e.target)} />
    </div>
  );
}
