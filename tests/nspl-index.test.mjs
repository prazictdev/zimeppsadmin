import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { computed, ref, reactive, watch, nextTick } from 'vue';
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc';
import { useNsplIndex } from '../app/composables/useNsplIndex.js';
import { useNsplHelper } from '../app/composables/useNsplHelper.js';

const base = '/api/v1/nspl/editions';
const published = { id: 7, status: 'PUBLISHED', products_count: 250 };
const response = (...data) => ({ status: true, data });
const status = (id, state) => ({ external_edition_id: id, index_status: state });

function setup(t, editions, client) {
  let mount, unmount;
  Object.assign(globalThis, {
    computed, ref, reactive, watch, useNsplHelper,
    onMounted(callback) { mount = callback; },
    onBeforeUnmount(callback) { unmount = callback; },
    useSanctumClient: () => client,
    useToast: () => ({ success() {}, error() {} }),
  });
  const model = useNsplIndex(() => editions.value);
  mount();
  t.after(unmount);
  return model;
}

test('requests published editions together and matches AI progress by external ID', async t => {
  const calls = [];
  const editions = ref([published, { id: 3, status: 'DRAFT' }, { ...published, id: 9 }, { id: 4, status: 'ARCHIVED' }]);
  const model = setup(t, editions, async (url, options) => {
    calls.push([url, options]);
    return response(status(9, 'NOT_INDEXED'), { ...status(7, 'PROCESSING'), indexed_product_count: 100, expected_product_count: 201 });
  });
  await nextTick();
  assert.deepEqual(calls, [[base + '/index-status', { method: 'POST', body: { edition_ids: [7, 9] } }]]);
  assert.equal(model.statuses.value[7].indexed_product_count, 100);
  assert.equal(model.statuses.value[7].expected_product_count, 201);
  assert.equal(model.statuses.value[9].index_status, 'NOT_INDEXED');
  editions.value = [];
  await nextTick();
  assert.deepEqual(model.statuses.value, {});
  assert.equal(calls.length, 1);
});

test('missing status remains unavailable and re-index reloads the AI status', async t => {
  const calls = [];
  const results = [response(), response(status(7, 'FAILED')), response(), response(status(7, 'PROCESSING'))];
  const model = setup(t, ref([published]), async url => {
    calls.push(url);
    return results.shift();
  });
  await nextTick();
  assert.equal(model.unavailable.value, true);
  await model.refresh();
  assert.equal(model.unavailable.value, false);
  assert.equal(model.statuses.value[7].index_status, 'FAILED');
  await model.reindex(7);
  assert.deepEqual(calls.slice(2), [base + '/7/reindex', base + '/index-status']);
  assert.equal(model.statuses.value[7].index_status, 'PROCESSING');
});

test('an older status poll cannot overwrite a newer page', async t => {
  const editions = ref([published]);
  let finish;
  const model = setup(t, editions, async () => {
    if (!finish) return new Promise(resolve => { finish = resolve; });
    return response(status(9, 'INDEXED'));
  });
  editions.value = [{ ...published, id: 9 }];
  await nextTick();
  finish(response(status(7, 'FAILED')));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(model.statuses.value[9].index_status, 'INDEXED');
  assert.equal(model.statuses.value[7], undefined);
});

test('the NSPL list, detail, publish and index status components compile', () => {
  for (const name of ['Editions', 'EditionDetail', 'EditionPublish', 'IndexStatus']) {
    const filename = '../app/components/nspl/' + name + '.vue';
    const { descriptor, errors } = parse(readFileSync(new URL(filename, import.meta.url), 'utf8'));
    assert.deepEqual(errors, []);
    compileScript(descriptor, { id: name });
    assert.deepEqual(compileTemplate({ source: descriptor.template.content, filename, id: name }).errors, []);
  }
});
