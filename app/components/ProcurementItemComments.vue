<template>
  <div class="indicator">
    <span v-if="count" class="indicator-item badge badge-primary badge-xs">{{ count }}</span>
    <button type="button" class="btn btn-ghost btn-square btn-sm" :aria-label="`Open comments${count ? ` (${count})` : ''}`" title="Comments" @click="open"><Icon name="lucide:message-square" class="h-4 w-4" /></button>
  </div>

  <dialog ref="dialog" class="modal" @cancel.prevent="dialog?.close()">
    <div class="modal-box max-w-2xl">
      <div class="flex items-start justify-between gap-4"><div><h3 class="text-lg font-bold">Item comments</h3><p class="mt-1 line-clamp-2 text-sm text-base-content/60">{{ itemTitle || 'Procurement item' }}</p></div><button class="btn btn-circle btn-ghost btn-sm" aria-label="Close comments" @click="dialog?.close()"><Icon name="lucide:x" /></button></div>
      <div v-if="loading" class="flex justify-center py-10"><span class="loading loading-spinner" /></div>
      <div v-else class="mt-5 max-h-80 space-y-3 overflow-y-auto pr-1">
        <article v-for="comment in comments" :key="comment.uuid" class="rounded-box border border-base-300 p-3"><div class="flex flex-wrap items-center justify-between gap-2"><p class="text-sm font-semibold">{{ comment.user?.name || 'User' }} <span class="badge badge-ghost badge-xs ml-1">{{ comment.author_context === 'ADMIN' ? 'Admin' : 'PE' }}</span></p><time class="text-xs text-base-content/50">{{ formatDate(comment.created_at) }}</time></div><p class="mt-2 whitespace-pre-wrap text-sm leading-6">{{ comment.body }}</p></article>
        <p v-if="!comments.length" class="rounded-box border border-dashed border-base-300 py-8 text-center text-sm text-base-content/50">No comments yet.</p>
      </div>
      <label class="fieldset mt-4"><span class="fieldset-legend">Add comment</span><textarea v-model.trim="draft" class="textarea w-full" rows="3" maxlength="5000" placeholder="Add to the discussion" /></label>
      <p v-if="errorMessage" class="mt-2 text-sm text-error">{{ errorMessage }}</p>
      <div class="modal-action"><button class="btn" @click="dialog?.close()">Close</button><button class="btn btn-primary" :disabled="saving || !draft" @click="save"><span v-if="saving" class="loading loading-spinner loading-xs" /><Icon v-else name="lucide:send" />Add comment</button></div>
    </div>
    <form method="dialog" class="modal-backdrop"><button>close</button></form>
  </dialog>
</template>

<script setup>
const props = defineProps({ itemUuid: { type: String, required: true }, itemType: { type: String, required: true }, itemTitle: { type: String, default: '' }, initialCount: { type: Number, default: 0 } })
const client = useSanctumClient()
const dialog = ref(null)
const comments = ref([])
const count = ref(props.initialCount)
const draft = ref('')
const loading = ref(false)
const saving = ref(false)
const errorMessage = ref('')
const formatDate = value => value ? new Intl.DateTimeFormat('en-ZW', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : '—'
const load = async () => { loading.value = true; errorMessage.value = ''; try { const response = await client(`/api/v1/procurement-item-comments/${props.itemType}/${props.itemUuid}`); comments.value = response?.data?.comments ?? []; count.value = response?.data?.count ?? comments.value.length } catch (error) { errorMessage.value = error?.data?.message || 'Comments could not be loaded.' } finally { loading.value = false } }
const open = () => { draft.value = ''; dialog.value?.showModal(); load() }
const save = async () => { if (!draft.value) return; saving.value = true; errorMessage.value = ''; try { const response = await client(`/api/v1/procurement-item-comments/${props.itemType}/${props.itemUuid}`, { method: 'POST', body: { body: draft.value } }); comments.value.push(response.data); count.value = comments.value.length; draft.value = '' } catch (error) { errorMessage.value = error?.data?.message || 'Comment could not be added.' } finally { saving.value = false } }
</script>
