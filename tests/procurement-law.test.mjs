import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createPinia, setActivePinia } from 'pinia';
import { ref } from 'vue';
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc';
import { useProcurementLawHelper } from '../app/composables/useProcurementLawHelper.js';
import { useS3Upload } from '../app/composables/useS3Upload.js';
import { useProcurementLawStore } from '../app/stores/procurementlaw.js';

const endpoint = '/api/v1/procurement-law-sources';
const library = (sources, kb_ready) => ({ status: true, data: { sources, kb_ready } });

function setup(client) {
  setActivePinia(createPinia());
  Object.assign(globalThis, {
    ref, useProcurementLawHelper, useProcurementLawStore, useS3Upload,
    useSanctumClient: () => client,
    useToast: () => ({ success() {}, error() {} }),
  });
  return useProcurementLawStore();
}

async function mountDialog() {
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
  return { dialog, tick };
}

const presign = '/api/v1/uploads/presign';
const key = 'procurement-law/17/51606c95-6f88-46c7-9f0e-8761ec16e822.pdf';
const signedUrl = 'https://bucket.test/' + key + '?signature=test';
const signed = { status: true, data: { key, presigned_url: signedUrl } };

test('only S3 receives the file and the library refreshes from the protected API', async (t) => {
  const calls = [];
  const row = { id: 42, status: 'ACTIVE', title: 'Act', index_status: 'PENDING', chunk_count: 0 };
  const store = setup(async (url, options) => {
    calls.push({ url, ...options });
    if (url === presign) return signed;
    if (options.method === 'POST') return { status: true, data: row };
    if (calls.length === 1) return library([], false);
    if (calls.length === 6) return library([{ ...row, index_status: 'INDEXED', chunk_count: 2 }], true);
    return library([row], false);
  });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, ...options });
    return { ok: true };
  });
  const { dialog, tick } = await mountDialog();
  assert.equal(calls.length, 1);
  dialog.formType.value = 'ACT';
  dialog.formTitle.value = 'Act';
  dialog.formCitation.value = 'Chapter 22';
  const file = new File(['Test legislation.'], 'act.pdf', { type: 'application/pdf' });
  dialog.onFile({ target: { files: [file] } });
  await dialog.submit();
  assert.deepEqual(calls.map(call => call.method), ['GET', 'POST', 'PUT', 'POST', 'GET']);
  assert.deepEqual(calls.map(call => call.url), [endpoint, presign, signedUrl, endpoint, endpoint]);
  assert.deepEqual(calls[1].body, { folder: 'procurement-law', filename: 'act.pdf', content_type: 'application/pdf' });
  assert.equal(calls[2].body, file);
  assert.deepEqual(calls[2].headers, { 'Content-Type': 'application/pdf' });
  assert.deepEqual(calls[3].body, {
    source_type: 'ACT', title: 'Act', citation: 'Chapter 22', unspsc_code: null, file_key: key,
  });
  assert.equal(store.sources[0].index_status, 'PENDING');
  assert.equal(store.kbReady, false);
  tick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(store.sources[0].chunk_count, 2);
  assert.equal(store.kbReady, true);
  tick();
  assert.equal(calls.length, 6);
});

test('the dialog stops on S3 failure and reuses an uploaded key on a registration retry', async (t) => {
  let registrations = 0;
  const store = setup(async (url, options) => {
    if (url === presign) return signed;
    if (options.method === 'GET') return library([], false);
    registrations++;
    if (registrations === 1) throw { data: { message: 'Index unavailable' } };
    return { status: true };
  });
  let attempts = 0;
  t.mock.method(globalThis, 'fetch', async () => ({ ok: ++attempts > 1, status: 403 }));
  const { dialog } = await mountDialog();
  dialog.onFile({ target: { files: [new File([], 'empty.pdf')] } });
  await dialog.submit();
  assert.match(store.uploadError, /50 MB/);
  assert.equal(attempts, 0);
  dialog.onFile({ target: { files: [new File(['content'], 'act.pdf')] } });
  await dialog.submit();
  assert.match(store.uploadError, /S3 upload failed \(403\)/);
  assert.equal(registrations, 0);
  await dialog.submit();
  assert.equal(store.uploadError, 'Index unavailable');
  await dialog.submit();
  assert.equal(attempts, 2);
  assert.equal(registrations, 2);
  assert.equal(store.uploadError, '');
  assert.equal(dialog.submitting.value, false);
});

test('a denied or invalid presign response never sends a file or registers a document', async (t) => {
  let denied = true;
  const store = setup(async (url) => {
    if (url === endpoint) return library([], false);
    if (denied) throw { response: { status: 403 }, data: { message: 'Missing upload permission.' } };
    return { status: true, data: { key } };
  });
  const put = t.mock.method(globalThis, 'fetch', async () => ({ ok: true }));
  const { dialog } = await mountDialog();
  dialog.onFile({ target: { files: [new File(['content'], 'act.pdf')] } });
  await dialog.submit();
  assert.equal(store.uploadError, 'Missing upload permission.');
  denied = false;
  await dialog.submit();
  assert.match(store.uploadError, /upload URL and key/);
  assert.equal(put.mock.callCount(), 0);
  assert.equal(dialog.submitting.value, false);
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
  assert.equal(await store.upload({ file_key: key }), false);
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
  assert.equal(await store.upload({ file_key: key }), false);
  assert.match(store.uploadError, /403 Forbidden/);
  assert.doesNotMatch(store.uploadError, /<html>/);
  assert.equal(await store.upload({ file_key: key }), false);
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
