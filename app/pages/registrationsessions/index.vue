<template>
  <div>
    <div class="card card-xs border border-base-200 bg-base-100">
      <div class="card-body">
        <div class="breadcrumbs text-sm"><ul><li><NuxtLink to="/">Home</NuxtLink></li><li>Supplier Registration Sessions</li></ul></div>
      </div>
    </div>
    <RegistrationSessions v-if="canAccess" :can-add="canAdd" :can-edit="canEdit" :can-delete="canDelete" />
    <div v-else role="alert" class="alert alert-error mt-3"><Icon name="lucide:alert-circle" /><span>You do not have permission to access this page.</span></div>
    <Loader :loading="store.loading" />
  </div>
</template>

<script setup>
definePageMeta({ layout: 'default' });
useHead({ title: 'Supplier Registration Sessions' });
const store = useRegistrationSessionStore();
const { guardPage, canAccess, canAdd, canEdit, canDelete } = useCheckPermission('registrationsessions');
onMounted(async () => {
  if (await guardPage()) await store.fetchAll();
});
</script>
