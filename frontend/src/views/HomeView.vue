<script setup>
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import MoviePoster from '../components/MoviePoster.vue'
import FilterDock from '../components/FilterDock.vue'
import FilterPanel from '../components/FilterPanel.vue'
import CinemaDrawer from '../components/CinemaDrawer.vue'
import { t } from '../i18n.js'
import { api, jsonBody } from '../api.js'
import { store } from '../store.js'

const options = ref({ libraries: [], genres: [], years: [], countries: [] })
const filters = ref({ libraries: [], genre: '', country: '', yearFrom: '', yearTo: '', excludeWatched: true })
const defaultFilters = ref(null)
const movie = ref(null)
const history = ref([])
const cursor = ref(-1)
const busy = ref(false)
const error = ref('')
const activeDrawer = ref('')
const draftFilters = ref(null)
const loadedOptions = ref(false)
const posterLayers = ref([])
const backdrop = ref('')
const available = computed(() => (options.value.libraries || []).reduce((sum, item) => sum + Number(item.count || 0), 0))
watch(movie, next => {
  if (!next || posterLayers.value.at(-1)?.movie.id === next.id) return
  const previous = posterLayers.value.find(layer => layer.ready)
  if (previous?.movie.id === next.id) {
    posterLayers.value = [previous]
    backdrop.value = previous.src.startsWith('data:') ? '' : previous.src
    return
  }
  const nextLayer = { movie: next, ready: false }
  posterLayers.value = previous ? [previous, nextLayer] : [nextLayer]
})
function todayDate() {
  const locale = document.documentElement.lang || 'zh-CN'
  return new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date())
}
const copyKey = computed(() => `${movie.value?.id}:${cursor.value}`)

function showFilters() {
  draftFilters.value = { ...filters.value, libraries: [...(filters.value.libraries || [])] }
  activeDrawer.value = 'filters'
}
function applyFilters() {
  filters.value = draftFilters.value
  activeDrawer.value = ''
  if (available.value) pick()
}
function rememberPoster(layer, src) {
  if (posterLayers.value.at(-1) !== layer) return
  layer.ready = true
  layer.src = src
  backdrop.value = src.startsWith('data:') ? '' : src
  posterLayers.value = [layer]
}
const metadata = computed(() => movie.value ? [movie.value.year, movie.value.library, movie.value.duration].filter(Boolean).join(' · ') : '')
const description = computed(() => movie.value?.overview || t('飞牛暂未提供这部影片的简介。或许，未知正是今晚最好的开场。'))

async function pick() {
  if (busy.value || !available.value) return
  busy.value = true
  error.value = ''
  try {
    const result = await api('/api/random', { method: 'POST', body: jsonBody({ filters: filters.value }) })
    movie.value = result.movie
    history.value = history.value.slice(0, cursor.value + 1)
    history.value.push(result.movie)
    cursor.value = history.value.length - 1
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
function previous() {
  if (busy.value || cursor.value <= 0) return
  cursor.value--
  movie.value = history.value[cursor.value]
}
async function play() {
  if (!movie.value) return
  const tab = window.open('', '_blank')
  try {
    const result = await api(`/api/play?id=${encodeURIComponent(movie.value.id)}`)
    if (tab) tab.location = result.url
    else location.href = result.url
  } catch (e) {
    if (tab) tab.close()
    error.value = e.status === 401 ? t('播放地址仅对管理员开放，请先登录。') : e.message
  }
}
function handleKeydown(event) {
  if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || activeDrawer.value || document.querySelector('dialog[open]')) return
  const target = event.target
  if (target instanceof Element && (target.isContentEditable || target.closest('input, select, textarea, button, a, [role="menu"], [role="menuitem"], [role="combobox"]'))) return
  if (event.code === 'Space' || event.key === 'ArrowRight') { event.preventDefault(); pick() }
  else if (event.key === 'ArrowLeft') { event.preventDefault(); previous() }
  else if (event.key === 'Enter') { event.preventDefault(); play() }
}
onMounted(async () => {
  window.addEventListener('keydown', handleKeydown)
  try {
    const [opts, defaults] = await Promise.all([api('/api/movies/options'), api('/api/random/defaults')])
    options.value = opts
    filters.value = defaults.filters
    defaultFilters.value = JSON.parse(JSON.stringify(defaults.filters))
    loadedOptions.value = true
    if (available.value > 0) await pick()
  } catch (e) { error.value = e.message; loadedOptions.value = true }
})
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))
</script>

<template>
  <div class="home-view cinema-stage">
    <div class="stage-bg" aria-hidden="true"><img v-if="backdrop" :src="backdrop" alt="" decoding="async" referrerpolicy="no-referrer"></div>
    <div class="stage-scrim" aria-hidden="true"></div>
    <section class="stage-copy" aria-live="polite">
      <template v-if="movie">
        <div :key="copyKey" class="stage-text">
          <span class="pick-label">{{ t('今日推荐') }} · {{ todayDate() }}</span>
          <h1 :class="{ 'long-title': movie.title.length > 14 }">{{ movie.title }}</h1>
          <p class="stage-meta">{{ metadata }}</p>
          <div class="stage-tags"><span v-for="tag in movie.genres" :key="tag">{{ tag }}</span><span v-if="movie.rating" class="rating">★ {{ Number(movie.rating).toFixed(1) }}</span><span v-if="movie.watched" class="watched-inline">{{ t('已看过') }}</span></div>
          <p class="overview">{{ description }}</p>
        </div>
        <div class="hero-actions">
          <button class="stage-primary" @click="play">▶ {{ t('立即播放') }}</button>
          <button class="stage-secondary" :disabled="busy" @click="pick">{{ busy ? t('正在挑选…') : t('↻ 换一部') }} <kbd>{{ t('空格') }}</kbd></button>
          <button class="stage-previous" :disabled="busy || cursor <= 0" :aria-label="t('上一部')" :title="t('上一部')" @click="previous">←</button>
          <button class="stage-secondary" @click="activeDrawer = 'details'">{{ t('查看完整信息') }}</button>
        </div>
      </template>
      <div v-else-if="!loadedOptions || busy" class="stage-empty"><h1>{{ t('正在挑选…') }}</h1></div>
      <div v-else class="stage-empty">
        <h1>{{ error ? t('今日想看') : t('媒体库还没有准备好') }}</h1>
        <p v-if="!error">{{ store.user ? t('前往管理设置连接飞牛，然后执行第一次同步。') : t('管理员完成飞牛连接与同步后，这里就会出现今晚的影片。') }}</p>
        <a v-if="store.user && !error" href="#/admin">{{ t('去连接飞牛') }}</a>
        <button v-if="available" type="button" class="apply-filters" @click="showFilters">{{ t('选片条件') }}</button>
      </div>
    </section>
    <figure v-if="movie || !loadedOptions || busy" class="stage-poster">
      <TransitionGroup name="cinema-poster">
        <MoviePoster v-for="layer in posterLayers" :key="layer.movie.id" class="poster-layer" :class="{ 'poster-ready': layer.ready }" :aria-hidden="!layer.ready" :movie="layer.movie" @source="src => rememberPoster(layer, src)" @metadata="data => { if (!layer.movie.overview) layer.movie.overview = data.overview }" />
      </TransitionGroup>
      <span v-if="movie?.watched" class="watched-badge">{{ t('已看过') }}</span>
    </figure>
    <div v-if="error" class="stage-error" role="alert"><span>{{ t(error) }}</span><button type="button" :aria-label="t('关闭')" @click="error = ''">×</button></div>
    <FilterDock v-model="filters" :options="options" :total="Number(store.config.movieCount || 0)" @open="showFilters" />
    <CinemaDrawer :open="activeDrawer === 'filters'" :title="t('选片条件')" @close="activeDrawer = ''">
      <FilterPanel v-if="draftFilters" v-model="draftFilters" :options="options" :reset-value="defaultFilters" variant="sheet" />
      <button class="apply-filters" type="button" :disabled="busy" @click="applyFilters">{{ available ? t('应用条件并换一部') : t('应用') }}</button>
    </CinemaDrawer>
    <CinemaDrawer :open="activeDrawer === 'details'" :title="t('影片详情')" @close="activeDrawer = ''">
      <div v-if="movie" class="movie-details"><h3>{{ movie.title }}</h3><p>{{ description }}</p><b>{{ t('媒体库') }}</b><span>{{ movie.library || t('未知') }}</span><b>{{ t('地区') }}</b><span>{{ movie.countries?.join(' / ') || t('未知') }}</span></div>
    </CinemaDrawer>
  </div>
</template>

<style scoped>
.cinema-stage{--stage-bg:#070908;--stage-ink:#f4f1ea;--stage-muted:rgba(244,241,234,.66);position:relative;isolation:isolate;min-height:100vh;min-height:100svh;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:clamp(28px,5vw,72px);overflow:hidden;padding:104px clamp(20px,5.2vw,84px) 116px;background:var(--stage-bg);color:var(--stage-ink)}.stage-bg,.stage-scrim{position:absolute;inset:0;z-index:-1;pointer-events:none}.stage-bg img{width:100%;height:100%;object-fit:cover;filter:blur(54px) saturate(1.15) brightness(.52);transform:scale(1.06);animation:stage-drift 24s linear infinite}.stage-scrim{background:linear-gradient(90deg,rgba(5,7,6,.95),rgba(5,7,6,.78) 34%,rgba(5,7,6,.34) 66%,rgba(5,7,6,.62)),linear-gradient(0deg,rgba(5,7,6,.96),rgba(5,7,6,.12) 34%,transparent 60%)}.stage-copy{z-index:1;width:min(100%,760px);min-width:0}.pick-label{display:block;margin-bottom:18px;color:#9ad7b6;font-size:11px;font-weight:650;letter-spacing:.22em;text-transform:uppercase}.stage-copy h1{max-width:12ch;margin:0 0 16px;font-size:clamp(46px,6.6vw,96px);font-weight:600;line-height:.98;letter-spacing:-.035em;overflow-wrap:anywhere}.stage-meta{color:var(--stage-muted);font-size:14px}.stage-tags{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0}.stage-tags>span{padding:6px 10px;border:1px solid rgba(255,255,255,.17);border-radius:999px;color:rgba(244,241,234,.82);font-size:12px}.stage-tags .rating{color:#eac27e}.stage-tags .watched-inline{color:#f4f1ea}.overview{max-width:57ch;margin:20px 0 24px;color:var(--stage-muted);font-size:15px;line-height:1.85;display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.hero-actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.hero-actions button{min-height:46px;padding:0 17px;border-radius:11px;font-size:13px;cursor:pointer}.stage-primary{border:1px solid #f3f0e7;color:#11140f;background:#f3f0e7;font-weight:650}.stage-secondary,.stage-previous{border:1px solid rgba(255,255,255,.18);color:var(--stage-ink);background:rgba(255,255,255,.08);backdrop-filter:blur(12px)}.stage-previous{width:46px;padding:0!important;font-size:19px!important}.stage-secondary kbd{margin-left:8px;padding:3px 6px;border:1px solid rgba(255,255,255,.18);border-radius:5px;color:var(--stage-muted);font-size:10px}.hero-actions button:hover:not(:disabled){transform:translateY(-1px);border-color:rgba(255,255,255,.38)}.stage-poster{position:relative;width:auto;height:clamp(320px,calc(100svh - 280px),760px);aspect-ratio:2/3;margin:0;overflow:hidden;border-radius:12px;background:#171a18;box-shadow:0 40px 90px -20px rgba(0,0,0,.85),0 0 0 1px rgba(255,255,255,.1)}.stage-poster :deep(img){display:block;width:100%;height:100%;object-fit:cover;opacity:1;transition:opacity .32s ease}.watched-badge{position:absolute;top:14px;left:14px;padding:6px 10px;border-radius:999px;color:white;background:rgba(24,34,28,.72);backdrop-filter:blur(10px);font-size:11px}.empty-state{max-width:560px}.empty-state h1{font-size:clamp(34px,5vw,64px)}.empty-state p{color:var(--stage-muted);line-height:1.8}.empty-state a{display:inline-flex;margin-top:12px;padding:12px 16px;border-radius:10px;color:#11140f;background:#f3f0e7}.stage-error{margin-top:18px;color:#ffc4bd;font-size:13px}.apply-filters{width:100%;min-height:44px;margin-top:18px;border:0;border-radius:10px;color:#11140f;background:#f3f0e7;font-weight:650}.movie-details{display:grid;grid-template-columns:auto 1fr;gap:12px;color:var(--stage-ink)}.movie-details p{grid-column:1/-1;color:var(--stage-muted);line-height:1.8}.movie-details b{color:var(--stage-muted)}
@media(min-width:1600px){.cinema-stage{padding-inline:max(84px,calc((100% - 1400px)/2))}}@media(min-width:1800px){.stage-poster{height:clamp(320px,calc(100svh - 280px),860px)}.stage-copy h1{font-size:clamp(46px,6.6vw,120px)}}@media(max-width:980px){.cinema-stage{grid-template-columns:minmax(0,1fr);justify-items:center;align-content:center;gap:22px;padding:92px 24px 104px}.stage-poster{order:-1;height:clamp(260px,34svh,400px)}.stage-copy{text-align:center}.stage-copy h1{margin-inline:auto;font-size:clamp(34px,7vw,54px)}.stage-tags,.hero-actions{justify-content:center}.overview{max-width:57ch;margin-inline:auto;-webkit-line-clamp:3}}@media(max-width:720px){.cinema-stage{gap:16px;padding:78px 20px 88px}.stage-poster{height:clamp(240px,38svh,340px)}.stage-copy h1{font-size:clamp(32px,9.6vw,44px)}.stage-copy .pick-label{margin-bottom:10px;font-size:9px}.stage-meta{margin-bottom:10px;font-size:12px}.stage-tags{gap:6px;margin:10px 0}.stage-tags>span{padding:5px 8px;font-size:11px}.overview{margin:12px auto 16px;font-size:13px;line-height:1.65;-webkit-line-clamp:2}.hero-actions{gap:7px}.hero-actions button{min-height:42px;padding:0 12px;font-size:12px}.stage-previous{width:42px;padding:0!important}.detail-button{order:5}}@media(prefers-reduced-motion:reduce){.stage-bg img{animation:none;filter:blur(24px) saturate(1.1) brightness(.55)}.hero-actions button{transition:none}}

@keyframes stage-drift { 0%, 100% { transform: scale(1.08); } 50% { transform: scale(1.12); } }
@keyframes stage-reveal { from { opacity: .25; } to { opacity: 1; } }
.stage-text { animation: stage-reveal .18s cubic-bezier(.22,.61,.36,1); }
.stage-copy h1.long-title { max-width: 100%; font-size: clamp(36px, 4.5vw, 70px); line-height: 1.06; }
.stage-empty { max-width: 560px; }
.stage-empty h1 { font-size: clamp(32px, 5vw, 64px); }
.stage-empty p { color: var(--stage-muted); line-height: 1.8; }
.stage-empty a { display: inline-flex; margin-top: 12px; padding: 12px 16px; border-radius: 10px; color: #11140f; background: #f3f0e7; }
.stage-poster > img { position: absolute; inset: 0; }
.stage-poster > .poster-layer { opacity: 0; pointer-events: none; }
.stage-poster > .poster-ready { opacity: 1; transition: opacity .32s cubic-bezier(.22,.61,.36,1); }
.stage-poster > .cinema-poster-leave-active { transition: opacity .32s cubic-bezier(.22,.61,.36,1); }
.stage-poster > .cinema-poster-leave-to { opacity: .99; }
.watched-badge { z-index: 2; }
.stage-error { z-index: 44; position: fixed; inset: auto 16px calc(84px + env(safe-area-inset-bottom)) auto; max-width: min(480px, calc(100vw - 32px)); display: flex; align-items: center; gap: 14px; padding: 8px 12px; border: 1px solid #8a504a; border-radius: 12px; background: #271a18; overflow-wrap: anywhere; }
.stage-error button { flex: 0 0 auto; min-width: 32px; min-height: 32px; border: 0; background: none; color: inherit; font-size: 20px; }
.movie-details { color: var(--text); overflow-wrap: anywhere; }
.movie-details h3 { grid-column: 1 / -1; margin: 0; font-size: 24px; }
.movie-details p, .movie-details b { color: var(--muted); }
.apply-filters:disabled { opacity: .55; }
@media (max-width: 980px) {
  .stage-bg img { animation: none; filter: blur(24px) saturate(1.1) brightness(.5); }
}
@media (max-width: 720px) { .cinema-stage { padding-bottom: calc(88px + env(safe-area-inset-bottom)); } .stage-copy h1.long-title { font-size: clamp(29px, 8vw, 38px); } .stage-secondary kbd { display: none; } .stage-error { bottom: calc(70px + env(safe-area-inset-bottom)); } }
@media (prefers-reduced-motion: reduce) { .stage-text { animation: none; } .stage-poster > .cinema-poster-enter-active, .stage-poster > .cinema-poster-leave-active { transition: none; } }
</style>
