<template>
  <main class="p-6">
    <div class="card outline card-xs outline-1 outline-base-200">
      <div class="card-body">
        <nav class="breadcrumbs text-sm" aria-label="Breadcrumb">
          <ul>
            <li><NuxtLink to="/">Home</NuxtLink></li>
            <li aria-current="page">Affirmative Groups</li>
          </ul>
        </nav>
      </div>
    </div>

    <div v-if="!canAccess" class="alert alert-error mt-3" role="alert">
      <Icon name="lucide:alert-circle" />
      <span>You do not have permission to access this page.</span>
    </div>
    <section v-else class="card mt-3 border border-base-200">
      <div class="card-body">
        <header class="flex flex-wrap items-center justify-between gap-3 border-b border-base-200 pb-2">
          <div>
            <h1 class="text-lg font-bold">Affirmative Groups</h1>
            <p class="text-xs text-base-content/65">Set which groups suppliers can select during registration and the requirements for each group.</p>
          </div>
          <button v-if="canAdd" class="btn btn-success btn-sm" type="button" @click="openEditor()">
            <Icon name="lucide:plus" /> New Affirmative Group
          </button>
        </header>
        <p v-if="pageError" class="alert alert-error" role="alert">{{ pageError }}</p>
        <div v-if="loading" class="flex justify-center py-10" role="status" aria-label="Loading affirmative groups">
          <span class="loading loading-spinner loading-lg" />
        </div>
        <template v-else>
          <div class="mt-3 flex flex-wrap items-center gap-3">
            <input v-model.trim="search" type="search" class="input input-bordered w-full max-w-xs" placeholder="Search affirmative groups..." aria-label="Search affirmative groups" />
            <select v-model="statusFilter" class="select select-bordered max-w-xs" aria-label="Filter by status">
              <option value="">All statuses</option>
              <option v-for="(label, status) in statusLabel" :key="status" :value="status">{{ label }}</option>
            </select>
          </div>
          <div class="mt-3 overflow-x-auto">
            <table class="table table-zebra w-full">
              <thead><tr><th scope="col">#</th><th scope="col">Group</th><th scope="col">Parameters</th><th scope="col">Status</th><th scope="col" class="text-right">Actions</th></tr></thead>
              <tbody>
                <tr v-if="!filteredGroups.length"><td colspan="5" class="text-center text-base-content/60">{{ groups.length ? 'No groups match your filters.' : 'No affirmative groups have been configured.' }}</td></tr>
                <tr v-for="(group, index) in filteredGroups" :key="group.uuid">
                  <td>{{ index + 1 }}</td>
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
                    <div class="flex flex-wrap justify-end gap-2">
                      <button v-if="canReview" class="btn btn-outline btn-sm" type="button" @click="openDeclarations(group)"><Icon name="lucide:inbox" /> Supplier declarations</button>
                      <button v-if="canEdit" class="btn btn-info btn-sm" type="button" @click="openEditor(group)"><Icon name="lucide:edit" /> Edit</button>
                      <button v-if="canEdit" class="btn btn-outline btn-sm" type="button" @click="openParameters(group)"><Icon name="lucide:sliders-horizontal" /> Parameters</button>
                      <button v-if="canEdit && group.status !== 'ACTIVE' && group.requirements.length" class="btn btn-success btn-sm" type="button" :disabled="changingStatus" @click="activate(group)"><Icon name="lucide:check" /> Activate</button>
                      <button v-if="canDelete && group.status !== 'ARCHIVED'" class="btn btn-warning btn-sm" type="button" :disabled="changingStatus" @click="openArchive(group)"><Icon name="lucide:archive" /> Archive</button>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>
    </section>

    <dialog ref="editor" class="modal" aria-labelledby="affirmative-group-editor" @cancel="preventCancelWhileSaving">
      <form class="modal-box max-w-lg space-y-4" @submit.prevent="save">
        <div class="flex items-center justify-between gap-3">
          <h2 id="affirmative-group-editor" class="text-lg font-bold">{{ editing ? 'Edit Affirmative Group' : 'New Affirmative Group' }}</h2>
          <button type="button" class="btn btn-ghost btn-circle" aria-label="Close" :disabled="saving" @click="editor.close()"><Icon name="lucide:x" /></button>
        </div>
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
        <div class="flex items-center justify-between gap-3">
          <h2 id="affirmative-group-parameters" class="text-lg font-bold">Parameters for {{ parameterGroup?.name }}</h2>
          <button type="button" class="btn btn-ghost btn-circle" aria-label="Close" :disabled="saving" @click="parametersDialog.close()"><Icon name="lucide:x" /></button>
        </div>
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

    <dialog ref="archiveDialog" class="modal" aria-labelledby="archive-group-title" @cancel="preventCancelWhileChangingStatus">
      <div class="modal-box">
        <div class="flex items-center justify-between gap-3">
          <h2 id="archive-group-title" class="text-lg font-bold">Archive Affirmative Group</h2>
          <button type="button" class="btn btn-ghost btn-circle" aria-label="Close" :disabled="changingStatus" @click="archiveDialog.close()"><Icon name="lucide:x" /></button>
        </div>
        <p class="py-4 text-sm">Suppliers will no longer be able to select <strong>{{ archiveGroup?.name }}</strong> during registration. Existing declarations will be kept.</p>
        <p v-if="archiveError" class="alert alert-error" role="alert">{{ archiveError }}</p>
        <div class="modal-action">
          <button type="button" class="btn" :disabled="changingStatus" @click="archiveDialog.close()">Cancel</button>
          <button type="button" class="btn btn-warning" :disabled="changingStatus" @click="archive">{{ changingStatus ? 'Archiving…' : 'Archive' }}</button>
        </div>
      </div>
    </dialog>

    <dialog ref="declarationsDialog" class="modal" aria-labelledby="group-declarations-title">
      <div class="modal-box max-w-4xl space-y-4">
        <header class="flex items-start justify-between gap-3 border-b border-base-200 pb-2">
          <div>
            <h2 id="group-declarations-title" class="text-lg font-bold">Supplier Declarations</h2>
            <p class="text-sm font-medium">{{ reviewingGroup?.name }}</p>
            <p class="mt-1 text-sm text-base-content/65">A declaration records a supplier’s claim that it qualifies for this group and the supporting documents it submitted during registration.</p>
          </div>
          <button type="button" class="btn btn-ghost btn-circle shrink-0" aria-label="Close" @click="declarationsDialog.close()"><Icon name="lucide:x" /></button>
        </header>
        <p v-if="reviewError" class="alert alert-error" role="alert">{{ reviewError }}</p>
        <div v-if="reviewLoading" class="flex justify-center py-8" role="status" aria-label="Loading supplier declarations">
          <span class="loading loading-spinner loading-lg" />
        </div>
        <div v-else class="overflow-x-auto">
          <table class="table table-zebra w-full">
            <thead><tr><th scope="col">Supplier</th><th scope="col">Submitted</th><th scope="col">Supporting documents</th></tr></thead>
            <tbody>
              <tr v-if="!declarations.data.length">
                <td colspan="3" class="py-6 text-center text-base-content/65">
                  {{ reviewLoadFailed ? 'Supplier declarations could not be loaded.' : reviewingGroup?.status === 'DRAFT' ? 'Activate this group before suppliers can select it during registration.' : 'No suppliers have submitted a declaration for this group.' }}
                </td>
              </tr>
              <tr v-for="declaration in declarations.data" :key="declaration.id">
                <td>
                  <p class="font-semibold">{{ declaration.company?.name }}</p>
                  <p class="text-xs text-base-content/65">{{ declaration.company?.regnumber }}</p>
                </td>
                <td class="whitespace-nowrap">{{ new Date(declaration.declared_at).toLocaleDateString('en-ZW') }}</td>
                <td>
                  <ul v-if="declaration.evidence.length" class="space-y-1">
                    <li v-for="file in declaration.evidence" :key="file.index">
                      <button class="btn btn-ghost btn-sm h-auto min-h-8 justify-start text-left" type="button" :title="file.name" @click="viewEvidence(declaration.id, file.index)">
                        <Icon name="lucide:file-text" /> {{ file.requirement }}
                      </button>
                    </li>
                  </ul>
                  <span v-else class="text-sm text-base-content/65">No documents attached</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="modal-action items-center">
          <div v-if="declarations.last_page > 1" class="mr-auto flex flex-wrap items-center gap-2">
            <button type="button" class="btn btn-sm" :disabled="reviewLoading || declarations.current_page <= 1" @click="loadDeclarations(declarations.current_page - 1)">Previous</button>
            <span class="text-xs text-base-content/65">Page {{ declarations.current_page }} of {{ declarations.last_page }}</span>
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
const search = ref('');
const statusFilter = ref('');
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
const filteredGroups = computed(() => {
  const query = search.value.toLowerCase();
  return groups.value.filter(group =>
    (!statusFilter.value || group.status === statusFilter.value) &&
    [group.name, group.description].some(field => field?.toLowerCase().includes(query)),
  );
});
const archiveDialog = ref(null);
const archiveGroup = ref(null);
const archiveError = ref('');
const declarationsDialog = ref(null);
const reviewingGroup = ref(null);
const declarations = ref({ data: [], current_page: 1, last_page: 1 });
const reviewLoading = ref(false);
const reviewError = ref('');
const reviewLoadFailed = ref(false);
let declarationRequest = 0;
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

function openArchive(group) {
  archiveGroup.value = group;
  archiveError.value = '';
  archiveDialog.value.showModal();
}

function preventCancelWhileChangingStatus(event) {
  if (changingStatus.value) event.preventDefault();
}

async function archive() {
  if (!canDelete.value || changingStatus.value || !archiveGroup.value) return;
  changingStatus.value = true;
  archiveError.value = '';
  try {
    await client(`${endpoint}/${archiveGroup.value.uuid}`, { method: 'DELETE' });
    archiveDialog.value.close();
    await load();
  } catch (error) {
    archiveError.value = errorText(error, 'Could not archive the group.');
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
  const requestId = ++declarationRequest;
  reviewLoading.value = true;
  reviewError.value = '';
  reviewLoadFailed.value = false;
  try {
    const response = await client(`${endpoint}/${reviewingGroup.value.uuid}/declarations`, { query: { page } });
    if (requestId === declarationRequest) declarations.value = response.data;
  } catch (error) {
    if (requestId === declarationRequest) {
      reviewError.value = errorText(error, 'Could not load declarations.');
      reviewLoadFailed.value = true;
    }
  } finally {
    if (requestId === declarationRequest) reviewLoading.value = false;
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
