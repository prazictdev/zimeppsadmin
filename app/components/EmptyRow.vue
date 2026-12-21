<template><tr><td :colspan="colspan" class="py-10 text-center text-sm text-base-content/45">{{ label }}</td></tr></template>
<script setup>defineProps({ colspan: { type: Number, required: true }, label: { type: String, required: true } })</script>
