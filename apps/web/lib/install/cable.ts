// Files for the saber's card, over the USB cable. The saber's side is
// `packages/codegen/src/cable.ts`, which every software built here has in it.

import { CABLE_PIECE } from '@kyberstation/codegen';
import type { SaberTalk } from './saberTalk';

export interface CardFile {
  /** From the top of the card, e.g. `KNabc/font.wav`. */
  path: string;
  content: Uint8Array;
}

/** `full`: the saber couldn't write it. `lost`: it stopped answering, or things kept arriving damaged. */
export class CardProblem extends Error {
  readonly why: 'full' | 'lost';
  // Written out, because scripts/cable-check runs this file as it is.
  constructor(why: 'full' | 'lost') {
    super(why);
    this.why = why;
  }
}

const TRIES = 4;
/** A slow card, and 16 KB on their way to it. */
const PIECE_MS = 10_000;
/** It reads the whole file. */
const SUM_MS = 60_000;

const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let i = 0; i < 8; i++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  return c;
});

/** The same sum the saber works out, as it writes it. */
export function sumOf(bytes: Uint8Array): string {
  let sum = 0xffffffff;
  for (const b of bytes) sum = (sum >>> 8) ^ TABLE[(sum ^ b) & 255]!;
  return ((sum ^ 0xffffffff) >>> 0).toString(16).toUpperCase();
}

const has = async (talk: SaberTalk, { path, content }: CardFile): Promise<boolean> =>
  (await talk.ask(`kyber_sum ${path}`, { waitMs: SUM_MS })).includes(`kyber_sum ${content.length} ${sumOf(content)}`);

/**
 * Puts files on the card, and leaves out those that are there already. Every
 * one is read back from the card at the end.
 * @param onPart 0 to 1
 */
export async function putOnCard(talk: SaberTalk, files: readonly CardFile[], onPart: (part: number) => void = () => {}): Promise<void> {
  const missing: CardFile[] = [];
  for (const file of files) if (!(await has(talk, file))) missing.push(file);
  const all = missing.reduce((n, f) => n + f.content.length, 0);
  let sent = 0;
  for (const file of missing) {
    for (let from = 0; from < file.content.length; from += CABLE_PIECE) {
      const piece = file.content.subarray(from, from + CABLE_PIECE);
      await putPiece(talk, file.path, from, piece);
      sent += piece.length;
      onPart(sent / all);
    }
    if (!(await has(talk, file))) throw new CardProblem('lost');
  }
}

async function putPiece(talk: SaberTalk, path: string, from: number, bytes: Uint8Array): Promise<void> {
  const command = `kyber_put ${from} ${bytes.length} ${sumOf(bytes)} ${path}`;
  for (let i = 0; i < TRIES; i++) {
    const answer = await talk.ask(command, { waitMs: PIECE_MS, bytes });
    if (answer.includes('kyber_put ok')) return;
    if (answer.includes('kyber_put full')) throw new CardProblem('full');
  }
  throw new CardProblem('lost');
}

/** Lets the computer open the card as a drive, or keeps it from doing so. */
export async function shareCard(talk: SaberTalk, on: boolean): Promise<void> {
  await talk.ask(`kyber_card ${on ? 'on' : 'off'}`);
}

/**
 * Whether the computer may open the card now. Ejecting it there ends that. Null
 * when the saber doesn't answer, or its software doesn't have our commands.
 */
export async function cardShared(talk: SaberTalk): Promise<boolean | null> {
  const answer = await talk.ask('kyber_card');
  return answer.includes('kyber_card on') ? true : answer.includes('kyber_card off') ? false : null;
}
