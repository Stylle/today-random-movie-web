<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import CinemaDrawer from '../components/CinemaDrawer.vue'
import FilterPanel from '../components/FilterPanel.vue'
import MoviePoster from '../components/MoviePoster.vue'
import { t } from '../i18n'
import { pageSizeForColumns } from '../library-layout.mjs'
import { api } from '../api.js'
import { store } from '../store.js'

const options = ref({ libraries: [], genres: [], years: [], countries: [] })
const filters = ref({ libraries: [], genre: '', country: '', yearFrom: '', yearTo: '', excludeWatched: false })
const query = ref('')
const items = ref([])
const total = ref(0)
const page = ref(1)
const pageSize = ref(28)
const busy = ref(true)
const error = ref('')
const optionsError = ref('')
const selected = ref(null)
const filterOpen = ref(false)
const playing = ref(false)
const playError = ref('')
const grid = ref(null)
let timer, observer, request
let generation = 0, ready = false, active = true

const pageCount = computed(() => Math.ceil(total.value / pageSize.value))
const syncDate = computed(() => {
  const date = new Date(store.config.lastSyncAt || '')
  return Number.isNaN(date.getTime()) ? null : date
})

async function load(next = 1, append = false) {
  if (!active) return
  request?.abort()
  const id = ++generation
  const controller = new AbortController()
  request = controller
  error.value = ''
  busy.value = true
  const params = new URLSearchParams({ page: String(next), pageSize: String(pageSize.value), q: query.value, yearFrom: filters.value.yearFrom, yearTo: filters.value.yearTo, genre: filters.value.genre, country: filters.value.country, excludeWatched: String(filters.value.excludeWatched) })
  for (const key of ['ratingMin', 'ratingMax']) { if (filters.value[key] != null) params.set(key, String(filters.value[key])) }
  filters.value.libraries.forEach(value => params.append('library', value))
  try {
    const result = await api('/api/movies?' + params, { signal: controller.signal })
    if (id !== generation) return
    const added = result.items || []
    if (append) {
      const currentIDs = new Set(items.value.map(item => item.id))
      items.value = [...items.value, ...added.filter(item => !currentIDs.has(item.id))]
    } else items.value = added
    total.value = result.total
    page.value = next
  } catch (e) {
    if (id === generation && e.name !== 'AbortError') {
      error.value = e.message
      if (!append) {
        items.value = []
        total.value = 0
        page.value = 1
      }
    }
  } finally {
    if (id === generation) busy.value = false
  }
}

function measureGrid() {
  if (!grid.value || selected.value || filterOpen.value) return
  const columns = getComputedStyle(grid.value).gridTemplateColumns.trim().split(/\s+/).filter(Boolean).length
  const next = pageSizeForColumns(columns)
  if (next !== pageSize.value) pageSize.value = next
}

function loadMore() {
  if (!busy.value && page.value < pageCount.value) load(page.value + 1, true)
}

function toggleLibrary(id) {
  const current = filters.value.libraries
  const libraries = id == null ? [] : current.includes(id) ? current.filter(value => value !== id) : [...current, id]
  filters.value = { ...filters.value, libraries }
}

function updateOverview(item, data) {
  if (!item.overview) item.overview = data.overview
}

function openFilters(event) {
  event.currentTarget.focus({ preventScroll: true })
  filterOpen.value = true
}

function openDetails(item, event) {
  event.currentTarget.focus({ preventScroll: true })
  playError.value = ''
  selected.value = item
}

async function play(item) {
  if (playing.value) return
  playing.value = true
  playError.value = ''
  let tab
  try {
    tab = window.open('', '_blank')
    if (tab) tab.opener = null
    const result = await api(`/api/play?id=${encodeURIComponent(item.id)}`)
    if (tab) tab.location = result.url
    else location.href = result.url
  } catch (e) {
    tab?.close()
    playError.value = e.status === 401 ? '播放地址仅对管理员开放，请先登录。' : e.message
  } finally {
    playing.value = false
  }
}

watch([filters, query, pageSize], () => {
  if (!ready) return
  clearTimeout(timer)
  request?.abort()
  generation++
  busy.value = true
  error.value = ''
  timer = setTimeout(() => load(), 220)
}, { deep: true })

watch([selected, filterOpen], measureGrid, { flush: 'post' })

onMounted(async () => {
  await nextTick()
  if (!active) return
  measureGrid()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measureGrid)
    observer.observe(grid.value)
  }
  const controller = new AbortController()
  request = controller
  try {
    options.value = await api('/api/movies/options', { signal: controller.signal })
  } catch (e) {
    if (active && e.name !== 'AbortError') optionsError.value = e.message
  }
  if (!active) return
  ready = true
  await load()
})

onUnmounted(() => { active = false; ready = false; clearTimeout(timer); request?.abort(); generation++; observer?.disconnect() })
</script>

<template>
  <div class="library-view">
    <section class="library-heading">
      <div>
        <p class="library-kicker">YOUR LIBRARY</p>
        <h1>{{ t('影片库') }}</h1>
        <p v-if="syncDate" class="library-sync">{{ t('上次同步：') }} <time :datetime="syncDate.toISOString()">{{ syncDate.toLocaleString() }}</time></p>
        <p v-else class="library-sync">{{ t('所有影片都来自最近一次飞牛同步。') }}</p>
      </div>
      <label class="library-search">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>
        <input v-model="query" type="search" :aria-label="t('搜索片名…')" :placeholder="t('搜索片名…')" />
      </label>
    </section>

    <div class="library-toolbar" role="group" :aria-label="t('选片偏好')">
      <div class="library-toolbar-controls">
        <button class="catalog-chip" type="button" :aria-pressed="!filters.libraries.length" @click="toggleLibrary(null)">{{ t('全部媒体库') }}</button>
        <button v-for="library in options.libraries" :key="library.id" class="catalog-chip" type="button" :aria-pressed="filters.libraries.includes(library.id)" @click="toggleLibrary(library.id)">
          {{ library.name }} <small>{{ library.count }}</small>
        </button>
        <button class="catalog-chip" :class="{ 'is-filtered': filters.genre }" type="button" aria-haspopup="dialog" @click="openFilters">{{ filters.genre || t('类型') }} <span aria-hidden="true">▾</span></button>
        <button class="catalog-chip" :class="{ 'is-filtered': filters.yearFrom || filters.yearTo }" type="button" aria-haspopup="dialog" @click="openFilters">
          {{ t('年份范围') }}<template v-if="filters.yearFrom || filters.yearTo"> · {{ filters.yearFrom || t('最早') }} – {{ filters.yearTo || t('最新') }}</template> <span aria-hidden="true">▾</span>
        </button>
        <button class="catalog-chip" :class="{ 'is-filtered': filters.ratingMin != null || filters.ratingMax != null }" type="button" aria-haspopup="dialog" @click="openFilters">
          {{ t('评分范围') }}<template v-if="filters.ratingMin != null || filters.ratingMax != null"> · {{ filters.ratingMin ?? 0 }} – {{ filters.ratingMax ?? 10 }}</template> <span aria-hidden="true">▾</span>
        </button>
        <button class="catalog-chip" :class="{ 'is-filtered': filters.country }" type="button" aria-haspopup="dialog" @click="openFilters">{{ filters.country || t('地区') }} <span aria-hidden="true">▾</span></button>
        <button class="catalog-chip" type="button" :aria-pressed="filters.excludeWatched" @click="filters.excludeWatched = !filters.excludeWatched">{{ t('排除已观看') }}</button>
      </div>
      <span class="library-total" role="status">{{ t('共') }} <b>{{ total.toLocaleString() }}</b> {{ t('部影片') }}</span>
    </div>

    <p v-if="playError && !selected" class="inline-error" role="alert">{{ t(playError) }}</p>
    <p v-if="optionsError" class="inline-error" role="alert">{{ optionsError }}</p>
    <p v-if="error" class="inline-error" role="alert">{{ error }}</p>
    <div ref="grid" class="library-grid" :aria-busy="busy">
      <article v-for="item in items" :key="item.id" class="library-card">
        <button type="button" class="library-card-detail" aria-haspopup="dialog" @click="openDetails(item, $event)">
          <span class="library-card-poster">
            <MoviePoster :movie="item" loading="lazy" alt="" @metadata="data => updateOverview(item, data)" />
            <span v-if="item.rating" class="library-rating">★ {{ Number(item.rating).toFixed(1) }}</span>
          </span>
          <b :title="item.title">{{ item.title }}</b>
          <small :title="[item.year, item.library].filter(Boolean).join(' · ')">{{ [item.year, item.library].filter(Boolean).join(' · ') }}</small>
        </button>
        <div class="library-quick-play">
          <button type="button" :aria-label="`${t('▶ 开始播放')} · ${item.title}`" :aria-disabled="playing" @click="play(item)"><span aria-hidden="true">▶</span></button>
        </div>
      </article>
    </div>
    <p v-if="busy && !items.length" class="library-message" role="status">{{ t('正在载入…') }}</p>
    <p v-else-if="!error && !items.length" class="library-message">{{ t('没有符合条件的影片。') }}</p>
    <div v-if="pageCount > 1" class="library-pagination">
      <button type="button" class="ghost library-more" :aria-disabled="busy || page >= pageCount" @click="loadMore">{{ busy ? t('正在载入…') : t('加载更多') }}</button>
      <span role="status">{{ page }} / {{ pageCount }}</span>
    </div>

    <CinemaDrawer :open="filterOpen" :title="t('选片偏好')" @close="filterOpen = false">
      <div class="library-filter-drawer"><FilterPanel v-model="filters" :options="options" :exclude-watched-default="false" /></div>
    </CinemaDrawer>
    <CinemaDrawer :open="!!selected" :title="t('影片详情')" @close="selected = null">
      <article v-if="selected" class="library-details">
        <div class="library-detail-header">
          <MoviePoster :movie="selected" alt="" @metadata="data => updateOverview(selected, data)" />
          <div>
            <h3>{{ selected.title }}</h3>
            <p>{{ [selected.year, selected.library, selected.duration].filter(Boolean).join(' · ') }}</p>
            <p v-if="selected.countries?.length">{{ selected.countries.join(' / ') }}</p>
            <div class="tags">
              <span v-for="tag in selected.genres" :key="tag">{{ tag }}</span>
              <span v-if="selected.rating">★ {{ Number(selected.rating).toFixed(1) }}</span>
              <span v-if="selected.watched">{{ t('已看过') }}</span>
            </div>
          </div>
        </div>
        <p class="library-detail-overview">{{ selected.overview || t('暂无简介。') }}</p>
        <button type="button" class="primary" :aria-disabled="playing" @click="play(selected)">{{ t('▶ 开始播放') }}</button>
        <p v-if="playError" class="inline-error" role="alert">{{ t(playError) }}</p>
      </article>
    </CinemaDrawer>
  </div>
</template>

<style scoped>
.library-view {
  --library-gutter: clamp(20px, 3vw, 68px);
  width: 100%;
  min-width: 0;
  padding: clamp(28px, 4vh, 44px) var(--library-gutter) 56px;
}
.library-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 16px 24px;
  margin: 0 0 22px;
}
.library-kicker { margin: 0 0 10px; color: var(--accent-strong); font-size: 11px; font-weight: 650; letter-spacing: .24em; }
.library-kicker::before {
  content: '';
  display: inline-block;
  width: 7px;
  height: 7px;
  margin-inline-end: 8px;
  border-radius: 50%;
  background: currentColor;
}
.library-heading h1 { margin: 0; font-size: clamp(34px, 3.6vw, 52px); line-height: 1.1; letter-spacing: -.035em; }
.library-sync { margin: 8px 0 0; color: var(--muted); font-size: 13px; }
.library-search {
  display: flex;
  align-items: center;
  gap: 9px;
  width: min(340px, 100%);
  padding-inline: 12px;
  border: 1px solid var(--border);
  border-radius: 11px;
  background: var(--surface);
  color: var(--muted);
}
.library-search:focus-within { border-color: var(--accent); }
.library-search svg { width: 18px; height: 18px; flex: none; }
.library-search input { min-width: 0; min-height: 42px; padding: 8px 0; border: 0; background: transparent; box-shadow: none; }
.library-toolbar {
  position: sticky;
  top: var(--movie-topbar-h, 72px);
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 12px 20px;
  margin: 0 0 24px;
  padding: 8px 0;
  border-block: 1px solid var(--border);
  background: var(--surface-solid);
  background: color-mix(in srgb, var(--surface-solid) 90%, transparent);
  backdrop-filter: blur(16px);
}
.library-toolbar-controls { display: flex; flex: 1 1 auto; gap: 8px; min-width: 0; overflow-x: auto; padding: 3px; scrollbar-width: thin; }
.catalog-chip {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 6px 12px;
  border: 1px solid var(--border);
  border-radius: 999px;
  color: var(--text);
  background: var(--surface);
  font-size: 12px;
  white-space: nowrap;
}
.catalog-chip small { color: var(--muted); }
.library-view .catalog-chip:hover { border-color: var(--accent); }
.catalog-chip[aria-pressed='true'], .catalog-chip.is-filtered { border-color: var(--accent); background: var(--accent-soft); color: var(--accent-strong); }
.library-total { flex: none; color: var(--muted); font-size: 13px; font-variant-numeric: tabular-nums; }
.library-total b { color: var(--text); }
.library-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 28px 18px; }
.library-card { position: relative; min-width: 0; }
.library-card-detail { display: block; width: 100%; padding: 0; border: 0; border-radius: 10px; background: none; color: var(--text); text-align: start; }
.library-card-poster { position: relative; display: block; aspect-ratio: 2 / 3; margin: 0 0 10px; overflow: hidden; border-radius: 10px; background: var(--bg-deep); }
.library-card-poster::after { position: absolute; inset: 0; background: rgb(0 0 0 / .34); opacity: 0; transition: opacity .18s ease; content: ''; }
.library-card-poster img { display: block; width: 100%; height: 100%; object-fit: cover; }
.library-card-detail > b, .library-card-detail > small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.library-card-detail > b { font-size: 14px; }
.library-card-detail > small { margin-top: 4px; color: var(--muted); font-size: 12px; }
.library-rating {
  position: absolute;
  z-index: 1;
  top: 8px;
  inset-inline-end: 8px;
  padding: 4px 8px;
  border: 1px solid rgb(255 255 255 / .2);
  border-radius: 999px;
  background: rgb(19 23 20 / .82);
  color: #f1ce92;
  font-size: 11px;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
  backdrop-filter: blur(8px);
}
.library-quick-play { position: absolute; inset: 0 0 auto; display: grid; place-items: center; aspect-ratio: 2 / 3; pointer-events: none; }
.library-quick-play button {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  padding: 0;
  border: 1px solid #f4f1ea;
  border-radius: 50%;
  color: #141916;
  background: #f4f1ea;
  opacity: 0;
  pointer-events: auto;
  transition: opacity .18s ease;
}
.library-card:focus-within .library-card-poster::after, .library-card:focus-within .library-quick-play button { opacity: 1; }
@media (hover: hover) and (pointer: fine) {
  .library-card:hover .library-card-poster::after, .library-card:hover .library-quick-play button { opacity: 1; }
}
@media (hover: none), (pointer: coarse) {
  .library-quick-play { align-items: end; justify-items: end; padding: 8px; }
  .library-quick-play button { width: 44px; height: 44px; opacity: 1; }
}
.library-message { padding: 34px 0; text-align: center; color: var(--muted); }
.library-pagination { display: grid; justify-items: center; gap: 8px; margin-top: 28px; color: var(--muted); font-size: 13px; font-variant-numeric: tabular-nums; }
.library-more { min-width: 140px; min-height: 42px; }
.library-view button[aria-disabled='true'], .library-details button[aria-disabled='true'] { opacity: .6; cursor: not-allowed; }
.library-filter-drawer :deep(.filter-panel) { padding: 0; border: 0; box-shadow: none; background: none; backdrop-filter: none; }
.library-filter-drawer :deep(.filter-grid) { grid-template-columns: minmax(0, 1fr); }
.library-filter-drawer :deep(.filter-head h3) { display: none; }
.library-detail-header { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.55fr); align-items: start; gap: 16px; }
.library-detail-header > img { display: block; width: 100%; aspect-ratio: 2 / 3; border-radius: 10px; background: var(--bg-deep); object-fit: cover; }
.library-detail-header h3 { margin: 0; font-size: clamp(18px, 5vw, 24px); overflow-wrap: anywhere; }
.library-detail-header p { margin: 8px 0; color: var(--muted); font-size: 13px; overflow-wrap: anywhere; }
.library-detail-overview { margin: 20px 0; line-height: 1.85; white-space: pre-line; overflow-wrap: anywhere; }
@media (min-width: 1800px) { .library-grid { grid-template-columns: repeat(auto-fill, minmax(152px, 1fr)); } }
@media (min-width: 981px) and (max-width: 1279px) { .library-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); } }
@media (min-width: 721px) and (max-width: 980px) { .library-grid { grid-template-columns: repeat(auto-fill, minmax(175px, 1fr)); gap: 20px 14px; } }
@media (max-width: 720px) {
  .library-view { --library-gutter: 16px; padding-top: 20px; }
  .library-heading { margin-bottom: 16px; }
  .library-search { width: 100%; }
  .library-toolbar { gap: 8px; margin-bottom: 18px; }
  .library-total { max-width: 30%; font-size: 12px; }
  .library-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 12px; }
}
@media (prefers-reduced-motion: reduce) { .library-card-poster::after, .library-quick-play button { transition: none; } }
</style>
