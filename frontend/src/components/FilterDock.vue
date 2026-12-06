<script setup>
import { computed } from 'vue'
import { t } from '../i18n.js'

const props = defineProps({ modelValue: { type: Object, required: true }, options: { type: Object, default: () => ({}) }, total: { type: Number, default: 0 } })
const emit = defineEmits(['open', 'update:modelValue'])
const libraryLabel = computed(() => {
  const selected = props.options.libraries?.filter(item => props.modelValue.libraries?.includes(item.id)) || []
  return !selected.length || selected.length === props.options.libraries?.length ? t('全部媒体库') : selected.map(item => item.name).join('、')
})
const yearLabel = computed(() => {
  const { yearFrom, yearTo, year } = props.modelValue
  return yearFrom || yearTo ? `${yearFrom || t('最早')}–${yearTo || t('最新')}` : year || t('全部年份')
})
const ratingLabel = computed(() => {
  const { ratingMin, ratingMax } = props.modelValue
  return ratingMin != null || ratingMax != null ? `${ratingMin ?? 0}–${ratingMax ?? 10}${t('分')}` : t('全部评分')
})
</script>

<template>
  <div class="filter-dock dock" role="group" :aria-label="t('选片条件')">
    <button type="button" class="dock-condition" @click="emit('open')"><span>{{ t('媒体库') }}</span><b>{{ libraryLabel }}</b></button>
    <button type="button" class="dock-condition" @click="emit('open')"><span>{{ t('类型') }}</span><b>{{ modelValue.genre || t('全部类型') }}</b></button>
    <button type="button" class="dock-condition" @click="emit('open')"><span>{{ t('年份') }}</span><b>{{ yearLabel }}</b></button>
    <button type="button" class="dock-condition" @click="emit('open')"><span>{{ t('评分') }}</span><b>{{ ratingLabel }}</b></button>
    <label class="dock-watched"><input type="checkbox" :checked="modelValue.excludeWatched" @change="emit('update:modelValue', { ...modelValue, excludeWatched: $event.target.checked })"><span>{{ t('排除已看') }}</span></label>
    <span class="dock-total">{{ total.toLocaleString() }} {{ t('部影片') }}</span>
    <button type="button" class="dock-open" @click="emit('open')">{{ t('选片条件') }}</button>
  </div>
</template>

<style scoped>
.filter-dock.filter-dock { padding-bottom: calc(10px + env(safe-area-inset-bottom)); }
:global(:root:not([data-theme='dark'])) .filter-dock { background: rgba(249, 247, 240, .94); color: #252c25; border-color: rgba(31, 42, 33, .15); }
:global(:root:not([data-theme='dark'])) .dock-condition, :global(:root:not([data-theme='dark'])) .dock-open { color: #252c25; background: rgba(39, 67, 48, .055); border-color: rgba(31, 42, 33, .16); }
:global(:root:not([data-theme='dark'])) .dock-condition span, :global(:root:not([data-theme='dark'])) .dock-watched, :global(:root:not([data-theme='dark'])) .dock-total { color: #4b574e; }
.dock-condition:focus-visible, .dock-open:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 2px; }
@media (max-width: 760px) { .filter-dock.filter-dock { padding-bottom: calc(8px + env(safe-area-inset-bottom)); } }

.filter-dock{position:fixed;z-index:45;inset:auto 0 0;min-height:74px;padding:10px clamp(18px,4.2vw,68px);display:flex;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.13);background:rgba(12,15,13,.76);backdrop-filter:blur(22px);color:#f4f1ea}.dock-condition{min-width:0;max-width:210px;padding:9px 13px;display:flex;flex-direction:column;gap:3px;border:1px solid rgba(255,255,255,.15);border-radius:999px;color:inherit;background:rgba(255,255,255,.055);text-align:left;cursor:pointer}.dock-condition span{color:rgba(244,241,234,.56);font-size:10px}.dock-condition b{overflow:hidden;font-size:12px;font-weight:500;text-overflow:ellipsis;white-space:nowrap}.dock-watched{display:flex;align-items:center;gap:7px;color:rgba(244,241,234,.8);font-size:12px;white-space:nowrap}.dock-watched input{width:16px;height:16px;min-height:0;accent-color:#9ad7b6}.dock-total{margin-left:auto;color:rgba(244,241,234,.62);font-size:12px;white-space:nowrap}.dock-open{display:none;padding:10px 14px;border:1px solid rgba(255,255,255,.18);border-radius:999px;color:#f4f1ea;background:rgba(255,255,255,.08)}@media(max-width:760px){.filter-dock{min-height:62px;padding:8px 12px;gap:8px;overflow-x:auto}.dock-condition{flex:0 0 auto;padding:8px 11px}.dock-watched,.dock-total{display:none}.dock-open{display:block;flex:0 0 auto}}@media(prefers-reduced-motion:reduce){.filter-dock{backdrop-filter:none}}
</style>
