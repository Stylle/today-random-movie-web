<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { t } from '../i18n'

const props = defineProps({ open: Boolean, title: { type: String, required: true } })
const emit = defineEmits(['close'])
const dialog = ref(null)
let trigger, overflow

function close() { emit('close') }
function restore() {
  if (overflow === undefined) return
  dialog.value?.close()
  document.body.style.overflow = overflow
  overflow = undefined
  if (trigger?.isConnected) trigger.focus({ preventScroll: true })
  trigger = null
}
watch(() => props.open, open => {
  if (!open) { restore(); return }
  if (!dialog.value || dialog.value.open) return
  trigger = document.activeElement
  overflow = document.body.style.overflow
  document.body.style.overflow = 'hidden'
  dialog.value.showModal()
}, { flush: 'post', immediate: false })
onBeforeUnmount(restore)
</script>

<template>
  <Teleport to="body">
    <dialog ref="dialog" class="cinema-drawer" :aria-label="title" @cancel.prevent="close" @click.self="close">
      <div class="cinema-drawer-content">
        <header><h2>{{ title }}</h2><button type="button" autofocus :aria-label="t('关闭')" @click="close">×</button></header>
        <slot v-if="open" />
      </div>
    </dialog>
  </Teleport>
</template>
