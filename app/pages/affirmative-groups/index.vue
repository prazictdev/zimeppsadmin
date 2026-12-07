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
          <thead><tr><th>Group</th><th>Parameters</th><th>Status</th><th class="text-right">Actions</th></tr></thead>
          <tbody>
            <tr v-if="loading"><td colspan="4">Loading groups…</td></tr>
            <tr v-else-if="!groups.length"><td colspan="4">No affirmative groups have been configured.</td></tr>
            <tr v-for="group in groups" :key="group.uuid">
              <td>
                <p class="font-semibold">{{ group.name }}</p>
                <p v-if="group.description" class="max-w-md whitespace-pre-line text-sm text-base-content/70">{{ group.description }}</p>
              </td>
              <td>
                <p v-if="!group.requirements.length" class="text-sm text-base-content/65">No parameters yet</p>
                <ul v-else class="space-y-1">
                  <li v-for="(rule, index) in group.requirements" :key="index">{{ rule.label }} <span class="text-xs text-base-content/65">· {{ rule.type === 'document' ? 'Document' : `At least ${rule.minimum_percentage}%` }}</span></li>
                </ul>
              </td>
              <td>
                <span class="badge badge-sm" :class="statusStyle[group.status]">{{ statusLabel[group.status] }}</span>
              </td>
              <td class="text-right">
                <button v-if="canReview" class="btn btn-ghost btn-sm" type="button" @click="openDeclarations(group)">Declarations</button>
                <button v-if="canEdit" class="btn btn-ghost btn-sm" type="button" @click="openEditor(group)">Edit</button>
                <button v-if="canEdit" class="btn btn-outline btn-sm" type="button" @click="openParameters(group)">Parameters</button>
                <button v-if="canEdit && group.status !== 'ACTIVE' && group.requirements.length" class="btn btn-primary btn-sm" type="button" :disabled="changingStatus" @click="activate(group)">Activate</button>
                <button v-if="canDelete && group.status !== 'ARCHIVED'" class="btn btn-ghost btn-sm text-error" type="button" :disabled="changingStatus" @click="archive(group)">Archive</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <dialog ref="editor" class="modal" aria-labelledby="affirmative-group-editor" @cancel="preventCancelWhileSaving">
      <form class="modal-box max-w-lg space-y-4" @submit.prevent="save">
        <h2 id="affirmative-group-editor" class="text-xl font-bold">{{ editing ? 'Edit affirmative group' : 'Add affirmative group' }}</h2>
        <p v-if="!editing" class="text-sm text-base-content/70">Save the group as a draft, then use Parameters to set its eligibility rules.</p>
        <p v-if="formError" class="alert alert-error" role="alert">{{ formError }}</p>
        <label class="fieldset">
          <span class="fieldset-legend">Group name</span>
          <input v-model.trim="form.name" class="input w-full" required maxlength="120" />
        </label>
        <label class="fieldset">
          <span class="fieldset-legend">Description</span>
          <textarea v-model.trim="form.description" class="textarea w-full" maxlength="1000" rows="2" />
        </label>
        <div class="modal-action">
          <button type="button" class="btn" :disabled="saving" @click="editor.close()">Cancel</button>
          <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Saving…' : editing ? 'Save changes' : 'Save draft' }}</button>
        </div>
      </form>
    </dialog>

    <dialog ref="parametersDialog" class="modal" aria-labelledby="affirmative-group-parameters" @cancel="preventCancelWhileSaving">
      <form class="modal-box max-w-2xl space-y-4" @submit.prevent="saveParameters">
        <h2 id="affirmative-group-parameters" class="text-xl font-bold">{{ parameterGroup?.name }} parameters</h2>
        <p v-if="formError" class="alert alert-error" role="alert">{{ formError }}</p>
        <section class="space-y-3" aria-labelledby="group-requirements">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 id="group-requirements" class="font-semibold">Eligibility rules</h3>
            <button type="button" class="btn btn-sm" :disabled="parameters.length >= 10 || saving" @click="addRule">Add parameter</button>
          </div>
          <p class="text-sm text-base-content/70">Suppliers must meet every saved parameter. {{ parameterGroup?.status === 'ACTIVE' ? 'Changes apply to future declarations as soon as you save.' : 'Activate the group when it is ready to appear in supplier registration.' }}</p>
          <p v-if="!parameters.length" class="rounded-box border border-dashed border-base-300 p-4 text-sm text-base-content/70">No parameters have been added yet.</p>
          <fieldset v-for="(rule, index) in parameters" :key="rule.key" class="fieldset rounded-box border border-base-300 p-3" :disabled="saving">
            <legend class="fieldset-legend">Parameter {{ index + 1 }}</legend>
            <div class="grid gap-3 sm:grid-cols-2">
              <label class="fieldset">
                <span class="fieldset-legend">Type</span>
                <select v-model="rule.type" class="select w-full">
                  <option value="document">Document upload</option>
                  <option value="gender">Gender and ownership percentage</option>
                  <option value="age">Age and ownership percentage</option>
                  <option v-if="rule.originalType === 'ownership'" value="ownership">Combined gender and age (existing rule)</option>
                </select>
              </label>
              <label class="fieldset">
                <span class="fieldset-legend">{{ rule.type === 'document' ? 'Document name' : 'Parameter name' }}</span>
                <input v-model.trim="rule.label" class="input w-full" required maxlength="160" />
              </label>
            </div>
            <div v-if="rule.type !== 'document'" class="grid gap-3 sm:grid-cols-3">
              <label class="fieldset">
                <span class="fieldset-legend">Minimum ownership (%)</span>
                <input v-model.number="rule.minimum_percentage" type="number" min="0.01" max="100" step="0.01" class="input w-full" required />
              </label>
              <label v-if="rule.type === 'gender' || rule.type === 'ownership'" class="fieldset">
                <span class="fieldset-legend">Gender</span>
                <select v-model="rule.gender" class="select w-full" required>
                  <option value="" disabled>Select gender</option>
                  <option value="female">Female</option><option value="male">Male</option><option value="other">Other</option>
                </select>
              </label>
              <label v-if="rule.type === 'age' || rule.type === 'ownership'" class="fieldset">
                <span class="fieldset-legend">Age under</span>
                <input v-model.number="rule.age_under" type="number" min="1" max="120" class="input w-full" required />
              </label>
            </div>
            <button type="button" class="btn btn-ghost btn-sm justify-self-end text-error" @click="parameters.splice(index, 1)">Remove parameter</button>
          </fieldset>
        </section>

        <div class="modal-action">
          <button type="button" class="btn" :disabled="saving" @click="parametersDialog.close()">Cancel</button>
          <button type="submit" class="btn btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Save parameters' }}</button>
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
const changingStatus = ref(false);
const pageError = ref('');
const formError = ref('');
const editor = ref(null);
const editing = ref(null);
const form = reactive({ name: '', description: '' });
const parametersDialog = ref(null);
const parameterGroup = ref(null);
const parameters = ref([]);
const statusLabel = { DRAFT: 'Draft', ACTIVE: 'Active', ARCHIVED: 'Archived' };
const statusStyle = { DRAFT: 'badge-warning badge-soft', ACTIVE: 'badge-success badge-soft', ARCHIVED: 'badge-ghost' };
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
  const type = rule.type === 'ownership'
    ? rule.gender && rule.age_under ? 'ownership' : rule.gender ? 'gender' : 'age'
    : rule.type ?? 'document';
  return {
    type,
    originalType: type,
    label: rule.label ?? '',
    minimum_percentage: rule.minimum_percentage ?? '',
    gender: rule.gender ?? '',
    age_under: rule.age_under ?? '',
    key: ++nextRuleKey,
  };
}

function addRule() {
  parameters.value.push(newRule());
}

function openParameters(group) {
  parameterGroup.value = group;
  parameters.value = group.requirements.map(newRule);
  formError.value = '';
  parametersDialog.value.showModal();
}

function openEditor(group = null) {
  editing.value = group;
  formError.value = '';
  Object.assign(form, {
    name: group?.name ?? '',
    description: group?.description ?? '',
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
    await client(uuid ? `${endpoint}/${uuid}` : endpoint, {
      method: uuid ? 'PUT' : 'POST',
      body: { name: form.name, description: form.description || null },
    });
    editor.value.close();
    await load();
  } catch (error) {
    formError.value = errorText(error, 'Could not save the group.');
  } finally {
    saving.value = false;
  }
}

async function saveParameters() {
  if (!parameterGroup.value || !canEdit.value || saving.value) return;
  saving.value = true;
  formError.value = '';
  try {
    const requirements = parameters.value.map(({ type, label, minimum_percentage, gender, age_under }) => ({
      type,
      label,
      ...(type !== 'document' && { minimum_percentage }),
      ...(['gender', 'ownership'].includes(type) && { gender }),
      ...(['age', 'ownership'].includes(type) && { age_under }),
    }));
    await client(`${endpoint}/${parameterGroup.value.uuid}/parameters`, {
      method: 'PUT',
      body: { requirements },
    });
    parametersDialog.value.close();
    await load();
  } catch (error) {
    formError.value = errorText(error, 'Could not save the parameters.');
  } finally {
    saving.value = false;
  }
}

async function activate(group) {
  if (!canEdit.value || changingStatus.value) return;
  changingStatus.value = true;
  pageError.value = '';
  try {
    await client(`${endpoint}/${group.uuid}/activate`, { method: 'POST' });
    await load();
  } catch (error) {
    pageError.value = errorText(error, 'Could not activate the group.');
  } finally {
    changingStatus.value = false;
  }
}

async function archive(group) {
  if (!canDelete.value || changingStatus.value || !window.confirm(`Archive “${group.name}”?`)) return;
  changingStatus.value = true;
  try {
    await client(`${endpoint}/${group.uuid}`, { method: 'DELETE' });
    await load();
  } catch (error) {
    pageError.value = errorText(error, 'Could not archive the group.');
  } finally {
    changingStatus.value = false;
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
