<template>
  <div class="card mt-3 border border-base-200">
    <div class="card-body">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-base-200 pb-2">
        <div>
          <span class="text-lg font-bold">Procurement law library</span>
          <p class="text-sm text-base-content/60">
            Upload procurement legislation as PDF or an UNSPSC code/title catalogue as CSV or text. Indexing runs in the background.
          </p>
        </div>
        <button v-if="canAdd" class="btn btn-primary btn-sm" type="button" @click="openUpload">
          <Icon name="lucide:upload" class="h-4 w-4" />
          Upload document
        </button>
      </div>

      <div v-if="!store.loading && store.kbReady !== null" class="mt-2 flex items-center gap-2">
        <span :class="['badge badge-sm', store.kbReady ? 'badge-success' : 'badge-warning']">
          {{ store.kbReady ? 'Knowledge base ready' : 'Not indexed' }}
        </span>
        <button class="btn btn-ghost btn-xs" type="button" @click="store.fetchAll()">Refresh</button>
      </div>

      <div v-if="store.loading" class="flex justify-center py-10">
        <span class="loading loading-spinner loading-lg" />
      </div>
      <div v-else-if="store.loadError" role="alert" class="alert alert-error mt-3">
        <span>{{ store.loadError }}</span>
        <button class="btn btn-sm" type="button" @click="store.fetchAll()">Retry</button>
      </div>
      <table v-else-if="store.kbReady !== null" class="table table-zebra mt-3 w-full">
        <thead>
          <tr>
            <th>#</th>
            <th>Type</th>
            <th>Title</th>
            <th>Citation</th>
            <th>UNSPSC</th>
            <th>Chunks</th>
            <th>Index status</th>
            <th class="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!store.sources.length">
            <td colspan="8" class="text-center text-base-content/50">No documents uploaded yet.</td>
          </tr>
          <tr v-for="(item, i) in store.sources" :key="item.id">
            <td>{{ i + 1 }}</td>
            <td>{{ item.source_type }}</td>
            <td>{{ item.title }}</td>
            <td class="text-sm">{{ item.citation || '—' }}</td>
            <td class="font-mono text-sm">{{ item.unspsc_code || '—' }}</td>
            <td>{{ item.chunk_count }}</td>
            <td class="text-xs">
              <span v-if="item.status === 'ARCHIVED'" class="badge badge-sm badge-ghost">ARCHIVED</span>
              <span v-else :class="['badge badge-sm', indexStatusClass(item.index_status)]">
                {{ item.index_status }}
              </span>
              <div v-if="item.indexed_at" class="mt-1">Last indexed {{ formatDate(item.indexed_at) }}</div>
            </td>
            <td class="text-right">
              <button v-if="canEdit && item.status === 'ACTIVE'" class="btn btn-ghost btn-xs" type="button" :disabled="['PENDING', 'PROCESSING'].includes(item.index_status)" @click="reindex(item.id)">
                Re-index
              </button>
              <button v-if="canDelete && item.status === 'ACTIVE'" class="btn btn-ghost btn-xs text-error" type="button" @click="archive(item)">
                Archive
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <dialog ref="uploadDialog" class="modal" @cancel="submitting && $event.preventDefault()">
      <div class="modal-box">
        <h3 class="text-lg font-bold">Upload procurement law document</h3>
        <form class="mt-4 space-y-3" @submit.prevent="submit">
          <label class="form-control w-full">
            <span class="label-text">Document type</span>
            <select v-model="formType" class="select select-bordered w-full" required>
              <option value="ACT">Act</option>
              <option value="REGULATIONS">Regulations</option>
              <option value="STATUTORY_INSTRUMENT">Statutory instrument</option>
              <option value="UNSPSC">UNSPSC</option>
            </select>
          </label>
          <label class="form-control w-full">
            <span class="label-text">Title</span>
            <input v-model.trim="formTitle" type="text" maxlength="255" class="input input-bordered w-full" required />
          </label>
          <label class="form-control w-full">
            <span class="label-text">Citation</span>
            <input v-model="formCitation" type="text" maxlength="500" class="input input-bordered w-full" placeholder="e.g. Chapter 22:23 or SI 5 of 2018" />
          </label>
          <label class="form-control w-full">
            <span class="label-text">UNSPSC code <span class="text-base-content/50">(optional)</span></span>
            <input
              v-model="formUnspscCode"
              type="text"
              inputmode="numeric"
              maxlength="8"
              pattern="\d{2}|\d{4}|\d{6}|\d{8}"
              class="input input-bordered w-full font-mono"
              placeholder="e.g. 44120000"
            />
            <span class="label-text-alt text-base-content/60">Enter a 2, 4, 6, or 8 digit segment, family, class, or commodity code.</span>
          </label>
          <label class="form-control w-full">
            <span class="label-text">PDF, TXT, MD or CSV file (up to 50 MB)</span>
            <input ref="fileInput" type="file" accept=".pdf,.txt,.md,.csv,application/pdf,text/plain,text/markdown,text/csv" class="file-input file-input-bordered w-full" required :disabled="submitting" @change="onFile" />
          </label>
          <div v-if="store.uploadError" role="alert" class="alert alert-error">{{ store.uploadError }}</div>
          <div class="modal-action">
            <button class="btn" type="button" :disabled="submitting" @click="closeUpload">Cancel</button>
            <button class="btn btn-primary" type="submit" :disabled="submitting">
              <span v-if="submitting" role="status">{{ uploadedKey ? 'Queuing for indexing…' : 'Uploading to S3…' }}</span>
              <span v-else>Upload &amp; index</span>
            </button>
          </div>
        </form>
      </div>
      <form method="dialog" class="modal-backdrop"><button :disabled="submitting">close</button></form>
    </dialog>
  </div>
</template>

<script setup>
defineProps({
  canAdd: { type: Boolean, default: false },
  canEdit: { type: Boolean, default: false },
  canDelete: { type: Boolean, default: false },
});

const store = useProcurementLawStore();
const { presignAndUpload } = useS3Upload();

const uploadDialog = ref(null);
const fileInput = ref(null);
const formType = ref('REGULATIONS');
const formTitle = ref('');
const formCitation = ref('');
const formUnspscCode = ref('');
const selectedFile = ref(null);
const uploadedKey = ref(null);
const submitting = ref(false);

function formatDate(iso) {
  return iso ? new Date(iso).toLocaleString() : '';
}

function indexStatusClass(status) {
  return {
    INDEXED: 'badge-success',
    FAILED: 'badge-error',
    PROCESSING: 'badge-info',
    PENDING: 'badge-warning',
  }[status] || 'badge-ghost';
}

function openUpload() {
  store.uploadError = '';
  formType.value = 'REGULATIONS';
  formTitle.value = '';
  formCitation.value = '';
  formUnspscCode.value = '';
  selectedFile.value = null;
  uploadedKey.value = null;
  if (fileInput.value) fileInput.value.value = '';
  uploadDialog.value?.showModal();
}

function closeUpload() {
  uploadDialog.value?.close();
}

function onFile(e) {
  store.uploadError = '';
  uploadedKey.value = null;
  selectedFile.value = e.target.files?.[0] ?? null;
}

async function submit() {
  const file = selectedFile.value;
  if (submitting.value || !file) return;
  if (!/\.(pdf|txt|md|csv)$/i.test(file.name) || !file.size || file.size > 50 * 1024 * 1024) {
    store.uploadError = 'Choose a non-empty PDF, TXT, MD or CSV file up to 50 MB.';
    return;
  }
  store.uploadError = '';
  submitting.value = true;
  try {
    if (!uploadedKey.value) {
      const { ok, key, error } = await presignAndUpload(file, 'procurement-law');
      if (!ok || !key) {
        store.uploadError = error || 'Could not upload the document to S3.';
        return;
      }
      uploadedKey.value = key;
    }
    const created = await store.upload({
      source_type: formType.value,
      title: formTitle.value,
      citation: formCitation.value || null,
      unspsc_code: formUnspscCode.value || null,
      file_key: uploadedKey.value,
    });
    if (created) closeUpload();
  } finally {
    submitting.value = false;
  }
}

async function reindex(id) {
  await store.reindex(id);
}

async function archive(item) {
  if (import.meta.client && !window.confirm(`Archive "${item.title}"?`)) return;
  await store.archive(item.id);
}

let refreshTimer;

onMounted(() => {
  store.fetchAll();
  refreshTimer = window.setInterval(() => {
    if (store.sources.some((source) => source.status === 'ACTIVE' && ['PENDING', 'PROCESSING'].includes(source.index_status))) {
      store.fetchAll(true);
    }
  }, 5000);
});

onBeforeUnmount(() => {
  if (refreshTimer) window.clearInterval(refreshTimer);
});
</script>
