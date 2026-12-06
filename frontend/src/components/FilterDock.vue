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
// 手机端只放一枚大按钮，把当前条件汇总成一行，避免小胶囊在窄屏里被挤成横向滚动条
const compactSummary = computed(() => [libraryLabel.value, props.modelValue.genre || t('全部类型'), yearLabel.value].join(' · '))
</script>

<template>
  <div class="filter-dock dock" role="group" :aria-label="t('选片条件')">
    <button type="button" class="dock-condition" @click="emit('open')"><span>{{ t('媒体库') }}</span><b>{{ libraryLabel }}</b></button>
    <button type="button" class="dock-condition" @click="emit('open')"><span>{{ t('类型') }}</span><b>{{ modelValue.genre || t('全部类型') }}</b></button>
    <button type="button" class="dock-condition" @click="emit('open')"><span>{{ t('年份') }}</span><b>{{ yearLabel }}</b></button>
    <button type="button" class="dock-condition" @click="emit('open')"><span>{{ t('评分') }}</span><b>{{ ratingLabel }}</b></button>
    <label class="dock-watched"><input type="checkbox" :checked="modelValue.excludeWatched" @change="emit('update:modelValue', { ...modelValue, excludeWatched: $event.target.checked })"><span>{{ t('排除已看') }}</span></label>
    <span class="dock-total">{{ total.toLocaleString() }} {{ t('部影片') }}</span>
    <button type="button" class="dock-compact" :aria-label="`${t('选片条件')} · ${compactSummary}`" @click="emit('open')">
      <svg class="dock-compact-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M3 5h18 M6.5 12h11 M10 19h4" /></svg>
      <span class="dock-compact-copy"><small>{{ t('选片条件') }}</small><b>{{ compactSummary }}</b></span>
      <span class="dock-compact-total">{{ total.toLocaleString() }} {{ t('部') }}</span>
    </button>
  </div>
</template>

<style scoped>
.filter-dock.filter-dock { padding-bottom: calc(9px + env(safe-area-inset-bottom)); }
.dock-condition:focus-visible, .dock-compact:focus-visible { outline: 2px solid var(--accent-strong); outline-offset: 2px; }
@media (max-width: 760px) { .filter-dock.filter-dock { padding-bottom: calc(8px + env(safe-area-inset-bottom)); } }

/* 悬浮胶囊：不再贴底通栏，左右居中、四角全圆，玻璃质感直接浮在海报上（居中定位见 immersive.css） */
.filter-dock{position:fixed;z-index:45;top:auto;right:auto;bottom:calc(16px + env(safe-area-inset-bottom));min-height:60px;padding:9px 12px;display:flex;align-items:center;gap:10px;border:1px solid rgba(255,255,255,.14);border-radius:999px;background:rgba(12,15,13,.6);backdrop-filter:blur(22px) saturate(130%);box-shadow:0 18px 44px -16px rgba(0,0,0,.55);color:#f4f1ea}.filter-dock .dock-condition{min-width:0;max-width:210px;padding:8px 16px;display:flex;flex-direction:column;gap:3px;border:1px solid rgba(255,255,255,.15);border-radius:999px;color:inherit;background:rgba(255,255,255,.055);text-align:left;cursor:pointer;transition:background-color .16s ease,border-color .16s ease}.filter-dock .dock-condition:hover{background:rgba(255,255,255,.11);border-color:rgba(255,255,255,.3)}.dock-condition span{color:rgba(244,241,234,.56);font-size:10px}.dock-condition b{overflow:hidden;font-size:12px;font-weight:500;text-overflow:ellipsis;white-space:nowrap}.dock-watched{display:flex;align-items:center;gap:7px;padding-inline:6px;color:rgba(244,241,234,.8);font-size:12px;white-space:nowrap}.dock-watched input{width:16px;height:16px;min-height:0;accent-color:#9ad7b6}.dock-total{margin-left:auto;color:rgba(244,241,234,.62);font-size:12px;white-space:nowrap}
/* 手机端的一枚大按钮，桌面端不出现 */
.filter-dock .dock-compact{display:none}
@media(max-width:760px){
  /* 整枚胶囊就是按钮本身：去掉内层描边，避免“胶囊套胶囊”两道壳 */
  .filter-dock{min-height:0;padding:0;gap:0}
  .filter-dock .dock-condition,.filter-dock .dock-watched,.filter-dock .dock-total{display:none}
  .filter-dock .dock-compact{display:flex;flex:1 1 auto;align-items:center;gap:11px;width:100%;min-height:56px;padding:9px 20px;border:0;border-radius:999px;color:inherit;background:transparent;box-shadow:none;text-align:left;cursor:pointer}
  .filter-dock .dock-compact:active{background:rgba(255,255,255,.1)}
  .dock-compact-icon{flex:0 0 20px;width:20px;height:20px;color:rgba(244,241,234,.72)}
  .dock-compact-copy{display:flex;flex:1 1 auto;min-width:0;flex-direction:column;gap:2px}
  .dock-compact-copy small{color:rgba(244,241,234,.58);font-size:11px;letter-spacing:.04em}
  .dock-compact-copy b{overflow:hidden;font-size:13px;font-weight:500;text-overflow:ellipsis;white-space:nowrap}
  .dock-compact-total{flex:0 0 auto;color:rgba(244,241,234,.6);font-size:11px;white-space:nowrap}
}
@media(prefers-reduced-motion:reduce){.filter-dock{backdrop-filter:none}}
</style>
