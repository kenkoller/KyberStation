// The compiler's own headers that ProffieOS and its libraries ask for. The rest,
// 15 MB for graphics cards, Intel chips and so on, would only be downloaded.
const NEEDED = /^(__float_\w+|__stdarg_\w+|__stddef_\w+|arm_acle|float|inttypes|iso646|limits|stdalign|stdarg|stdbool|stddef|stdint|tgmath)\.h$/;

/** From headers.tar of github.com/kenkoller/kyberstation-compiler, by their name in the pack. */
export function headersFrom(tar) {
  const files = {};
  for (let at = 0; at + 512 <= tar.length && tar[at] !== 0; ) {
    const text = (from, length) => tar.toString('latin1', at + from, at + from + length).split('\0')[0];
    const size = parseInt(text(124, 12), 8);
    const name = text(0, 100).replace(/^(\.\/)?(usr\/)?include\//, '');
    if (/^[0\0]$/.test(String.fromCharCode(tar[at + 156])) && NEEDED.test(name)) files[`include/${name}`] = tar.subarray(at + 512, at + 512 + size);
    at += 512 + Math.ceil(size / 512) * 512;
  }
  if (!files['include/stddef.h'] || !files['include/float.h']) throw new Error('the headers are not where they should be');
  return files;
}
