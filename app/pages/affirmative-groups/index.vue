<template>
  <main class="mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6">
    <header class="flex flex-wrap items-center justify-between gap-4 rounded-box border border-base-300 bg-base-100 p-5">
      <div>
        <h1 class="text-2xl font-bold">Affirmative groups</h1>
        <p class="mt-1 text-sm text-base-content/70">Set the ownership and evidence requirements suppliers must meet when declaring a group.</p>
      </div>
      <button v-if="canAdd" class="btn btn-primary" type="button" @click="openEditor()">
        <Icon name="lucide:plus" /> Add group
      </button>
    </header>

    <p v-if="!canAccess" class="alert alert-warning" role="alert">You do not have permission to view affirmative groups.</p>
    <template v-else>
      <p v-if="pageError" class="alert alert-error" role="alert">{{ pageError }}</p>
      <div class="overflow-x-auto rounded-box border border-base-300 bg-base-100">
        <table class="table">
          <thead><tr><th>Group</th><th>Requirements</th><th>Status</th><th class="text-right">Actions</th></tr></thead>
          <tbody>
            <tr v-if="loading"><td colspan="4">Loading groups…</td></tr>
            <tr v-else-if="!groups.length"><td colspan="4">No affirmative groups have been configured.</td></tr>
            <tr v-for="group in groups" :key="group.uuid">
              <td>
                <p class="font-semibold">{{ group.name }}</p>
                <p v-if="group.description" class="max-w-md whitespace-pre-line text-sm text-base-content/70">{{ group.description }}</p>
              </td>
              <td>
                <ul class="space-y-1">
                  <li v-for="(rule, index) in group.requirements" :key="index">{{ rule.label }} <span class="text-xs text-base-content/65">· {{ rule.type === 'document' ? 'Document' : `At least ${rule.minimum_percentage}%` }}</span></li>
                </ul>
              </td>
              <td><span class="badge badge-sm" :class="group.active ? 'badge-success badge-soft' : 'badge-ghost'">{{ group.active ? 'Active' : 'Archived' }}</span></td>
              <td class="text-right">
                <button v-if="canReview" class="btn btn-ghost btn-sm" type="button" @click="openDeclarations(group)">Declarations</button>
                <button v-if="canEdit" class="btn btn-ghost btn-sm" type="button" @click="openEditor(group)">Edit</button>
                <button v-if="canDelete && group.active" class="btn btn-ghost btn-sm text-error" type="button" :disabled="archiving" @click="archive(group)">Archive</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <dialog ref="editor" class="modal" aria-labelledby="affirmative-group-editor" @cancel="preventCancelWhileSaving">
      <form class="modal-box max-w-2xl space-y-4" @submit.prevent="save">
        <h2 id="affirmative-group-editor" class="text-xl font-bold">{{ editing ? 'Edit affirmative group' : 'Add affirmative group' }}</h2>
        <p v-if="formError" class="alert alert-error" role="alert">{{ formError }}</p>
        <label class="fieldset">
          <span class="fieldset-legend">Group name</span>
          <input v-model.trim="form.name" class="input w-full" required maxlength="120" />
        </label>
        <label class="fieldset">
          <span class="fieldset-legend">Description</span>
          <textarea v-model.trim="form.description" class="textarea w-full" maxlength="1000" rows="2" />
        </label>
        <label class="label">
          <input v-model="form.active" class="checkbox" type="checkbox" /> Show this group to suppliers
        </label>

        <section class="space-y-3" aria-labelledby="group-requirements">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 id="group-requirements" class="font-semibold">Requirements</h3>
            <button type="button" class="btn btn-sm" :disabled="form.requirements.length >= 10" @click="addRule">Add requirement</button>
          </div>
          <p class="text-sm text-base-content/70">Suppliers must meet every requirement in this group.</p>
          <fieldset v-for="(rule, index) in form.requirements" :key="rule.key" class="fieldset rounded-box border border-base-300 p-3">
            <legend class="fieldset-legend">Requirement {{ index + 1 }}</legend>
            <div class="grid gap-3 sm:grid-cols-2">
              <label class="fieldset">
                <span class="fieldset-legend">Type</span>
                <select v-model="rule.type" class="select w-full">
                  <option value="ownership">Shareholder ownership</option>
                  <option value="document">Supporting document</option>
                </select>
              </label>
              <label class="fieldset">
                <span class="fieldset-legend">{{ rule.type === 'document' ? 'Document name' : 'Requirement name' }}</span>
                <input v-model.trim="rule.label" class="input w-full" required maxlength="160" />
              </label>
            </div>
            <div v-if="rule.type === 'ownership'" class="grid gap-3 sm:grid-cols-3">
              <label class="fieldset">
                <span class="fieldset-legend">Minimum ownership (%)</span>
                <input v-model.number="rule.minimum_percentage" type="number" min="0.01" max="100" step="0.01" class="input w-full" required />
              </label>
              <label class="fieldset">
                <span class="fieldset-legend">Gender</span>
                <select v-model="rule.gender" class="select w-full">
                  <option value="">Any</option>
                  <option value="female">Female</option><option value="male">Male</option><option value="other">Other</option>
                </select>
              </label>
              <label class="fieldset">
                <span class="fieldset-legend">Age under (optional)</span>
                <input v-model.number="rule.age_under" type="number" min="1" max="120" class="input w-full" />
              </label>
            </div>
            <button v-if="form.requirements.length > 1" type="button" class="btn btn-ghost btn-sm justify-self-end text-error" @click="form.requirements.splice(index, 1)">Remove requirement</button>
          </fieldset>
        </section>

        <div class="modal-action">
          <button type="button" class="btn" :disabled="saving" @click="editor.close()">Cancel</button>
          <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Save group' }}</button>
        </div>
      </form>
    </dialog>

    <dialog ref="declarationsDialog" class="modal" aria-labelledby="group-declarations-title">
      <div class="modal-box max-w-3xl space-y-4">
        <h2 id="group-declarations-title" class="text-xl font-bold">{{ reviewingGroup?.name }} declarations</h2>
        <p v-if="reviewError" class="alert alert-error" role="alert">{{ reviewError }}</p>
        <p v-if="reviewLoading">Loading declarations…</p>
        <p v-else-if="!declarations.data.length">No declarations have been submitted.</p>
        <ul v-else class="divide-y divide-base-300">
          <li v-for="declaration in declarations.data" :key="declaration.id" class="py-3">
            <p class="font-semibold">{{ declaration.company?.name }}</p>
            <p class="text-sm text-base-content/70">{{ declaration.company?.regnumber }} · {{ new Date(declaration.declared_at).toLocaleDateString('en-ZW') }}</p>
            <ul v-if="declaration.evidence.length" class="mt-2 space-y-1">
              <li v-for="file in declaration.evidence" :key="file.index">
                <button class="btn btn-ghost btn-sm" type="button" @click="viewEvidence(declaration.id, file.index)">
                  <Icon name="lucide:file-text" /> {{ file.requirement }} · {{ file.name }}
                </button>
              </li>
            </ul>
          </li>
        </ul>
        <div class="modal-action justify-between">
          <div class="flex gap-2">
            <button type="button" class="btn btn-sm" :disabled="reviewLoading || declarations.current_page <= 1" @click="loadDeclarations(declarations.current_page - 1)">Previous</button>
            <button type="button" class="btn btn-sm" :disabled="reviewLoading || declarations.current_page >= declarations.last_page" @click="loadDeclarations(declarations.current_page + 1)">Next</button>
          </div>
          <form method="dialog"><button class="btn">Close</button></form>
        </div>
      </div>
    </dialog>
  </main>
</template>

<script setup>
definePageMeta({ layout: 'default', sanctum: { authOnly: true } });
useHead({ title: 'Affirmative groups' });

const client = useSanctumClient();
const { canAccess, canAdd, canEdit, canDelete, can } = useCheckPermission('affirmativegroups');
const canReview = computed(() => can('can.review.affirmativegroups'));
const endpoint = '/api/v1/affirmative-groups';
const groups = ref([]);
const loading = ref(false);
const saving = ref(false);
const archiving = ref(false);
const pageError = ref('');
const formError = ref('');
const editor = ref(null);
const editing = ref(null);
const form = reactive({ name: '', description: '', active: true, requirements: [] });
const declarationsDialog = ref(null);
const reviewingGroup = ref(null);
const declarations = ref({ data: [], current_page: 1, last_page: 1 });
const reviewLoading = ref(false);
const reviewError = ref('');
let nextRuleKey = 0;

function errorText(error, fallback) {
  return Object.values(error?.data?.errors ?? {}).flat().join(' ') || error?.data?.message || fallback;
}

async function load() {
  if (!canAccess.value) return;
  loading.value = true;
  pageError.value = '';
  try {
    groups.value = (await client(endpoint)).data ?? [];
  } catch (error) {
    pageError.value = errorText(error, 'Could not load affirmative groups.');
  } finally {
    loading.value = false;
  }
}

function newRule(rule = {}) {
  return { type: 'ownership', label: '', minimum_percentage: '', gender: '', age_under: '', ...rule, key: ++nextRuleKey };
}

function addRule() {
  form.requirements.push(newRule());
}

function openEditor(group = null) {
  editing.value = group;
  formError.value = '';
  Object.assign(form, {
    name: group?.name ?? '',
    description: group?.description ?? '',
    active: group?.active ?? true,
    requirements: group ? group.requirements.map(newRule) : [newRule()],
  });
  editor.value.showModal();
}

function preventCancelWhileSaving(event) {
  if (saving.value) event.preventDefault();
}

async function save() {
  const uuid = editing.value?.uuid;
  if (saving.value || (uuid ? !canEdit.value : !canAdd.value)) return;
  saving.value = true;
  formError.value = '';
  try {
    const requirements = form.requirements.map(({ type, label, minimum_percentage, gender, age_under }) =>
      type === 'document' ? { type, label } : {
        type, label, minimum_percentage, gender: gender || null, age_under: age_under || null,
      },
    );
    await client(uuid ? `${endpoint}/${uuid}` : endpoint, {
      method: uuid ? 'PUT' : 'POST',
      body: { name: form.name, description: form.description || null, active: form.active, requirements },
    });
    editor.value.close();
    await load();
  } catch (error) {
    formError.value = errorText(error, 'Could not save the group.');
  } finally {
    saving.value = false;
  }
}

async function archive(group) {
  if (!canDelete.value || archiving.value || !window.confirm(`Archive “${group.name}”?`)) return;
  archiving.value = true;
  try {
    await client(`${endpoint}/${group.uuid}`, { method: 'DELETE' });
    await load();
  } catch (error) {
    pageError.value = errorText(error, 'Could not archive the group.');
  } finally {
    archiving.value = false;
  }
}

function openDeclarations(group) {
  reviewingGroup.value = group;
  declarations.value = { data: [], current_page: 1, last_page: 1 };
  declarationsDialog.value.showModal();
  loadDeclarations(1);
}

async function loadDeclarations(page) {
  reviewLoading.value = true;
  reviewError.value = '';
  try {
    const response = await client(`${endpoint}/${reviewingGroup.value.uuid}/declarations`, { query: { page } });
    declarations.value = response.data;
  } catch (error) {
    reviewError.value = errorText(error, 'Could not load declarations.');
  } finally {
    reviewLoading.value = false;
  }
}

async function viewEvidence(declaration, index) {
  const tab = window.open();
  if (!tab) {
    reviewError.value = 'Allow pop-ups for this site to view the supporting document.';
    return;
  }

  tab.opener = null;
  reviewError.value = '';
  try {
    const { data } = await client(`${endpoint}/${reviewingGroup.value.uuid}/declarations/${declaration}/evidence/${index}`);
    tab.location.href = data.url;
  } catch (error) {
    tab.close();
    reviewError.value = errorText(error, 'Could not open the supporting document.');
  }
}

onMounted(load);
</script>
