<template>
  <div>
    <button class="btn btn-ghost btn-xs" title="Gateway parameters" @click="openModal">
      <Icon name="lucide:key-round" class="h-3.5 w-3.5" />
    </button>

    <dialog :id="modalId" class="modal">
      <div class="modal-box max-w-3xl">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h3 class="text-lg font-bold">{{ item.name }} parameters</h3>
            <p class="mt-1 text-sm text-base-content/55">
              Configure encrypted gateway credentials for each invoice currency.
            </p>
          </div>
          <button class="btn btn-ghost btn-circle" type="button" @click="closeModal">
            <Icon name="lucide:x" />
          </button>
        </div>

        <div class="alert alert-info mt-4 text-sm">
          <Icon name="lucide:shield-check" class="h-5 w-5" />
          <span>Keys and secrets are encrypted at rest. Saved values are never displayed again.</span>
        </div>

        <div class="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div>
            <div v-if="store.parametersLoading" class="flex justify-center py-10">
              <span class="loading loading-spinner loading-md" />
            </div>

            <div v-else-if="store.parameters.length" class="overflow-x-auto rounded-box border border-base-300">
              <table class="table table-sm">
                <thead>
                  <tr>
                    <th>Currency</th>
                    <th>Credentials</th>
                    <th>Status</th>
                    <th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="parameter in store.parameters" :key="parameter.id">
                    <td>
                      <span class="font-semibold">{{ parameter.currency?.code }}</span>
                      <span class="block text-xs text-base-content/50">{{ parameter.currency?.name }}</span>
                    </td>
                    <td>
                      <span class="badge badge-success badge-sm gap-1">
                        <Icon name="lucide:lock-keyhole" class="h-3 w-3" /> Configured
                      </span>
                    </td>
                    <td>
                      <span class="badge badge-sm" :class="parameter.is_active ? 'badge-success' : 'badge-neutral'">
                        {{ parameter.is_active ? 'Active' : 'Inactive' }}
                      </span>
                    </td>
                    <td>
                      <div class="flex justify-end gap-1">
                        <button class="btn btn-ghost btn-xs" type="button" title="Edit" @click="editParameter(parameter)">
                          <Icon name="lucide:pencil" class="h-3.5 w-3.5" />
                        </button>
                        <button class="btn btn-ghost btn-xs text-error" type="button" title="Delete" @click="deleteParameter(parameter)">
                          <Icon name="lucide:trash-2" class="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div v-else class="rounded-box border border-dashed border-base-300 px-5 py-10 text-center">
              <Icon name="lucide:key-round" class="mx-auto h-8 w-8 text-base-content/30" />
              <p class="mt-2 text-sm font-medium">No currency parameters configured</p>
              <p class="mt-1 text-xs text-base-content/50">Add credentials before enabling this provider for payments.</p>
            </div>
          </div>

          <form class="rounded-box border border-base-300 p-4" @submit.prevent="saveParameter">
            <div class="flex items-center justify-between gap-3">
              <h4 class="font-semibold">{{ editingId ? 'Update parameters' : 'Add parameters' }}</h4>
              <button v-if="editingId" class="btn btn-ghost btn-xs" type="button" @click="resetForm">Cancel edit</button>
            </div>

            <fieldset class="fieldset mt-3">
              <legend class="fieldset-legend">Currency</legend>
              <select v-model.number="form.currency_id" class="select select-bordered w-full" required>
                <option :value="null" disabled>Select currency</option>
                <option v-for="currency in currencies.items" :key="currency.id" :value="currency.id">
                  {{ currency.code }} — {{ currency.name }}
                </option>
              </select>
            </fieldset>

            <fieldset class="fieldset">
              <legend class="fieldset-legend">Integration key</legend>
              <input
                v-model.trim="form.key"
                type="password"
                autocomplete="new-password"
                class="input input-bordered w-full"
                :required="!editingId"
                :placeholder="editingId ? 'Leave blank to retain' : 'Enter gateway key'"
              />
            </fieldset>

            <fieldset class="fieldset">
              <legend class="fieldset-legend">Integration secret</legend>
              <input
                v-model.trim="form.secret"
                type="password"
                autocomplete="new-password"
                class="input input-bordered w-full"
                :required="!editingId"
                :placeholder="editingId ? 'Leave blank to retain' : 'Enter gateway secret'"
              />
            </fieldset>

            <label class="mt-3 flex cursor-pointer items-center gap-3">
              <input v-model="form.is_active" type="checkbox" class="toggle toggle-success" />
              <span class="text-sm font-medium">Active for this currency</span>
            </label>

            <button class="btn btn-primary mt-5 w-full" type="submit" :disabled="saving">
              <span v-if="saving" class="loading loading-spinner loading-xs" />
              <Icon v-else name="lucide:save" class="h-4 w-4" />
              {{ editingId ? 'Update' : 'Save' }}
            </button>
          </form>
        </div>

        <div class="modal-action">
          <button class="btn" type="button" @click="closeModal">Close</button>
        </div>
      </div>
    </dialog>
  </div>
</template>

<script setup>
const props = defineProps({ item: { type: Object, required: true } })
const store = usePaymentMethodStore()
const currencies = useCurrencyStore()
const modalId = computed(() => `payment_method_parameters_${props.item.id}`)
const editingId = ref(null)
const saving = ref(false)

const emptyForm = () => ({ currency_id: null, key: '', secret: '', is_active: true })
const form = reactive(emptyForm())

async function openModal() {
  resetForm()
  await Promise.all([store.fetchParameters(props.item.id), currencies.fetchAll({ lookup: true })])
  document.getElementById(modalId.value)?.showModal()
}

function closeModal() {
  document.getElementById(modalId.value)?.close()
}

function resetForm() {
  editingId.value = null
  Object.assign(form, emptyForm())
}

function editParameter(parameter) {
  editingId.value = parameter.id
  Object.assign(form, {
    currency_id: parameter.currency_id,
    key: '',
    secret: '',
    is_active: parameter.is_active,
  })
}

async function saveParameter() {
  saving.value = true
  const payload = {
    currency_id: form.currency_id,
    key: form.key || null,
    secret: form.secret || null,
    is_active: form.is_active,
  }
  const saved = await store.saveParameter(props.item.id, editingId.value, payload)
  saving.value = false
  if (saved) resetForm()
}

async function deleteParameter(parameter) {
  if (!window.confirm(`Remove ${parameter.currency?.code} credentials for ${props.item.name}?`)) return
  const removed = await store.removeParameter(props.item.id, parameter.id)
  if (removed && editingId.value === parameter.id) resetForm()
}
</script>
