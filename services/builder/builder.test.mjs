// node --test services/builder/*.test.mjs
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { checkConfig, MAX_BYTES } from './guard.mjs';
import { createBuilder } from './server.mjs';
import { BuildError, errorLines } from './toolchain.mjs';

const V3 = '#ifdef CONFIG_TOP\n#include "proffieboard_v3_config.h"\n#endif\n';
const known = (header) => header === 'props/saber_fett263_buttons.h';
const check = (text) => checkConfig(text, known);

describe('what a config.h may contain', () => {
  it('takes the configs we ship', () => {
    for (const [name, board] of [['v2-standard', 'v2'], ['v3-standard', 'v3'], ['v3-oled', 'v3']]) {
      const text = readFileSync(new URL(`../../firmware-configs/${name}.h`, import.meta.url), 'utf8');
      assert.deepEqual(checkConfig(text, () => true), { board }, name);
    }
  });

  it('takes a prop file, comments, texts and defines over several lines', () => {
    const text = `${V3}
      #include "../props/saber_fett263_buttons.h"
      // don't mind the quote, nor "../../secret", nor asm(x)
      /* #include </etc/passwd> \\ */
      #define TWO_LINES 1 + \\
        2
      Preset presets[] = { { "Obi;common", "tracks/a.wav", StylePtr<Red>(), "asm ## \\"x\\"" } };`;
    assert.deepEqual(check(text), { board: 'v3' });
  });

  const refused = {
    'nothing': '',
    'a file of the computer': `${V3}#include "/etc/passwd"`,
    'a way out of the folder': `${V3}#include "../../secret.h"`,
    'a way out through a folder we allow': `${V3}#include "../props/../../secret.h"`,
    'a system header': `${V3}#include <fstream>`,
    'an include made by a macro': `${V3}#define F "x"\n#include F`,
    'a header ProffieOS does not have': `${V3}#include "../props/nope.h"`,
    'an include cut in two': `${V3}#inc\\\nlude "/etc/passwd"`,
    'an include with a comment in it': `${V3}#/* */include "/etc/passwd"`,
    'the other spelling of #': `${V3}%:include "/etc/passwd"`,
    'embedding a file': `${V3}#embed "/etc/passwd"`,
    'including once more': `${V3}#include_next "x.h"`,
    'assembler': `${V3}asm(".incbin \\"/etc/passwd\\"");`,
    'assembler cut in two': `${V3}as\\\nm(".incbin");`,
    'assembler made by a macro': `${V3}#define J(a,b) a##b\nJ(as,m)(".incbin")`,
    'assembler spelled with a code': `${V3}\\u0061sm("x");`,
    'a pragma': `${V3}#pragma GCC optimize("O3")`,
    'a hidden pragma': `${V3}_Pragma("GCC x")`,
    'a raw string that hides code': `${V3}const char* a = R"(" /* )"; asm("x"); /* */ ;`,
    'a comment without an end': `${V3}/* x`,
    'a text without an end': `${V3}const char* a = "x\n;`,
    'no board': '#define X 1',
    'two boards': `${V3}#include "proffieboard_v2_config.h"`,
    'the first Proffieboard': '#include "proffieboard_v1_config.h"',
    'too much': V3 + ' '.repeat(MAX_BYTES),
  };
  for (const [name, text] of Object.entries(refused)) {
    it(`refuses ${name}`, () => assert.ok(check(text).problem));
  }
});

describe('the builder', () => {
  const builds = [];
  let result = async (config) => Buffer.from(`firmware for ${config.length}`);
  const server = createBuilder({
    toolchain: {
      hasHeader: known,
      build: (config, board) => {
        builds.push(board);
        return result(config);
      },
    },
    allowOrigins: ['https://example.org'],
  });
  let url;
  before(() => new Promise((ready) => server.listen(0, '127.0.0.1', () => {
    url = `http://127.0.0.1:${server.address().port}`;
    ready();
  })));
  after(() => server.close());
  const post = (body, headers = {}) => fetch(`${url}/build`, { method: 'POST', body, headers });

  it('says what it builds with', async () => {
    const about = await (await fetch(url)).json();
    assert.equal(about.proffieos, 'v7.12');
    assert.equal(about.waiting, 0);
  });

  it('answers with the software, and remembers it', async () => {
    const first = await post(V3);
    assert.equal(first.status, 200);
    assert.equal(await first.text(), `firmware for ${V3.length}`);
    assert.equal(await (await post(V3)).text(), `firmware for ${V3.length}`);
    assert.deepEqual(builds, ['v3']);
  });

  it('only listens to sites it knows', async () => {
    assert.equal((await post(V3, { Origin: 'https://elsewhere.example' })).status, 403);
    assert.equal((await post(V3, { Origin: 'http://localhost:3000' })).headers.get('access-control-allow-origin'), 'http://localhost:3000');
    assert.equal((await post(V3, { Origin: 'https://example.org' })).status, 200);
  });

  it('says why a file is refused, without building it', async () => {
    const before = builds.length;
    const res = await post(`${V3}#include "/etc/passwd"`);
    assert.equal(res.status, 400);
    assert.match((await res.json()).why, /ProffieOS has no file/);
    assert.equal(builds.length, before);
  });

  it('passes on what the compiler said, and builds again next time', async () => {
    const good = result;
    result = async () => {
      throw new BuildError('compile', ['kyberstation.h:3:1: error: x']);
    };
    const res = await post(`${V3}broken`);
    assert.equal(res.status, 422);
    assert.deepEqual(await res.json(), { problem: 'compile', lines: ['kyberstation.h:3:1: error: x'] });
    result = good;
    assert.equal((await post(`${V3}broken`)).status, 200);
  });

  it('builds one at a time and refuses when the line is too long', async () => {
    let atOnce = 0;
    let most = 0;
    const good = result;
    result = async () => {
      most = Math.max(most, ++atOnce);
      await new Promise((r) => setTimeout(r, 20));
      atOnce--;
      return Buffer.from('x');
    };
    const all = await Promise.all(Array.from({ length: 13 }, (_, i) => post(`${V3}#define N ${i}`)));
    result = good;
    assert.equal(most, 1);
    assert.equal(all.filter((r) => r.status === 200).length, 10);
    assert.equal(all.filter((r) => r.status === 503).length, 3);
  });
});

it("doesn't show the folders of the computer it runs on", () => {
  const said = '/Users/me/work/v3/ProffieOS/config/kyberstation.h:12:3: error: nope\nIn file included from /Users/me/x\n';
  assert.deepEqual(errorLines(said + said), ['kyberstation.h:12:3: error: nope']);
});
