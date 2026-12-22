import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createPinia, setActivePinia } from 'pinia';
import { ref } from 'vue';
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc';
import { useProcurementLawHelper } from '../app/composables/useProcurementLawHelper.js';
import { useProcurementLawStore } from '../app/stores/procurementlaw.js';

const endpoint = '/api/v1/procurement-law-sources';
const library = (sources, kb_ready) => ({ status: true, data: { sources, kb_ready } });

function setup(client) {
  setActivePinia(createPinia());
  Object.assign(globalThis, {
    ref, useProcurementLawHelper, useProcurementLawStore,
    useSanctumClient: () => client,
    useToast: () => ({ success() {}, error() {} }),
  });
  return useProcurementLawStore();
}

test('the upload dialog sends the file and metadata, then the table refreshes from the protected API', async () => {
  const calls = [];
  const row = { id: 42, status: 'ACTIVE', title: 'Act', index_status: 'PENDING', chunk_count: 0 };
  const store = setup(async (url, options) => {
    calls.push({ url, ...options });
    if (options.method === 'POST') return { status: true, data: row };
    if (calls.length === 1) return library([], false);
    if (calls.length === 4) return library([{ ...row, index_status: 'INDEXED', chunk_count: 2 }], true);
    return library([row], false);
  });
  const filename = '../app/components/procurementlaw/index.vue';
  const { descriptor } = parse(readFileSync(new URL(filename, import.meta.url), 'utf8'));
  assert.deepEqual(compileTemplate({ source: descriptor.template.content, filename, id: 'law' }).errors, []);
  const code = compileScript(descriptor, { id: 'law' }).content;
  const component = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
  let tick;
  globalThis.window = { setInterval(callback) { tick = callback; } };
  globalThis.onMounted = (callback) => callback();
  globalThis.onBeforeUnmount = () => {};
  const dialog = component.default.setup({}, { expose() {} });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.length, 1);
  dialog.formType.value = 'ACT';
  dialog.formTitle.value = 'Act';
  dialog.formCitation.value = 'Chapter 22';
  dialog.onFile({ target: { files: [new File(['Test legislation.'], 'act.txt')] } });
  await dialog.submit();
  assert.deepEqual(calls.map(call => call.method), ['GET', 'POST', 'GET']);
  assert.ok(calls.every(call => call.url === endpoint));
  const payload = calls[1].body;
  assert.equal(payload.get('source_type'), 'ACT');
  assert.equal(payload.get('citation'), 'Chapter 22');
  assert.equal(payload.get('file').name, 'act.txt');
  assert.equal(await payload.get('file').text(), 'Test legislation.');
  assert.equal(store.sources[0].index_status, 'PENDING');
  assert.equal(store.kbReady, false);
  tick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(store.sources[0].chunk_count, 2);
  assert.equal(store.kbReady, true);
  tick();
  assert.equal(calls.length, 4);
});

test('an empty library, failed request and successful retry have distinct states', async () => {
  const responses = [library([], false), { status: false }, library([{ id: 9, chunk_count: 8 }], true)];
  const store = setup(async () => responses.shift());
  await store.fetchAll();
  assert.equal(store.kbReady, false);
  assert.equal(store.loadError, '');
  await store.fetchAll();
  assert.equal(store.kbReady, null);
  assert.ok(store.loadError);
  await store.fetchAll();
  assert.equal(store.loadError, '');
  assert.equal(store.kbReady, true);
  assert.equal(store.sources[0].chunk_count, 8);
});

test('a failed upload keeps the error in the dialog and does not announce success', async () => {
  const store = setup(async () => {
    throw { data: { message: 'The file must be a PDF or text document.' } };
  });
  assert.equal(await store.upload(new FormData()), false);
  assert.equal(store.uploadError, 'The file must be a PDF or text document.');
  assert.equal(store.kbReady, null);
});

test('an HTML 403 is distinguished from a Laravel permission denial without displaying raw HTML', async () => {
  const reason = 'You are not permitted to add procurement law sources.';
  const responses = [
    { response: { status: 403 }, data: '<html>Forbidden</html>' },
    { response: { status: 403 }, data: { message: reason } },
  ];
  const store = setup(async () => { throw responses.shift(); });
  assert.equal(await store.upload(new FormData()), false);
  assert.match(store.uploadError, /403 Forbidden/);
  assert.doesNotMatch(store.uploadError, /<html>/);
  assert.equal(await store.upload(new FormData()), false);
  assert.equal(store.uploadError, reason);
});

test('a slow poll cannot overwrite the library fetched after an action', async () => {
  let finish;
  const store = setup(async (url, options) => {
    if (options.method === 'POST') {
      assert.equal(url, endpoint + '/42/reindex');
      return { status: true };
    }
    if (!finish) return new Promise(resolve => { finish = resolve; });
    return library([{ id: 42, index_status: 'PENDING' }], false);
  });
  const poll = store.fetchAll(true);
  await store.reindex(42);
  finish(library([], true));
  await poll;
  assert.equal(store.kbReady, false);
  assert.equal(store.sources[0].id, 42);
});
