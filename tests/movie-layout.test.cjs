const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
test('library page size fills complete rows and respects backend limit', async () => {
  const { pageSizeForColumns } = await import('../frontend/src/library-layout.mjs');
  for (const columns of [1, 2, 3, 5, 7, 8, 20]) {
    assert.equal(pageSizeForColumns(columns), columns * 4);
    assert.equal(pageSizeForColumns(columns) % columns, 0);
  }
  assert.equal(pageSizeForColumns(NaN), 4);
  assert.equal(pageSizeForColumns(0), 4);
  assert.equal(pageSizeForColumns(100), 100);
});
test('library uses responsive page size, cancels obsolete requests and cleans observers', () => {
  const view = read('frontend/src/views/LibraryView.vue');
  assert.match(view, /pageSize: String\(pageSize.value\)/);
  assert.doesNotMatch(view, /pageSize: '30'|total > 30/);
  assert.match(view, /new ResizeObserver/);
  assert.match(view, /id !== generation/);
  assert.match(view, /observer\?\.disconnect/);
});
// Route layout, drawer keyboard behavior and account actions are exercised
// against the running app by scripts/browser-regression.cjs.
test('cinema home fills the viewport and drops the persistent sidebar', () => {
  const home = read('frontend/src/views/HomeView.vue');
  const app = read('frontend/src/MovieWorkspace.vue');
  const css = read('frontend/src/style.css');
  const immersive = read('frontend/src/immersive.css');
  assert.match(home, /class="home-view cinema-stage"/);
  assert.match(home, /min-height:100svh/);
  assert.match(home, /aspect-ratio:2\/3/);
  const homeStyles = home.split('<style scoped>')[1] || '';
  // Vue 的 scoped 编译会把 :global(...) 之后的选择器整段丢掉，浅色规则必须放在全局样式表
  assert.doesNotMatch(homeStyles, /:global\(/);
  const light = read('frontend/src/theme-light.css');
  assert.match(light, /:root\[data-theme='light'\] \.cinema-stage \{/);
  assert.match(light, /#f3f0e7/);
  assert.match(light, /#315c42/);
  assert.match(light, /\.cinema-stage \.stage-primary/);
  assert.match(light, /:root\[data-theme='light'\] \.cinema-stage \.stage-bg img \{[^}]*brightness\(1\.2/);
  assert.match(read('frontend/src/main.js'), /import '\.\/theme-light\.css'/);
  const dock = read('frontend/src/components/FilterDock.vue');
  assert.doesNotMatch(dock, /:global\(/);
  assert.match(light, /:root\[data-theme='light'\] \.filter-dock \{/);
  assert.match(app, /'cinema-route': store\.user && cinema/);
  assert.match(app, /v-if="store\.user"/);
  assert.match(app, /workspace-brand/);
  assert.match(app, /href="#\/today"/);
  assert.match(app, /workspace-page/);
  assert.match(immersive, /--movie-sidebar-width: 208px/);
  assert.match(immersive, /\.movie-workspace \{ padding-left: var\(--movie-sidebar-width\); \}/);
  assert.match(immersive, /\.cinema-main \{\s*width: 100%;/);
  assert.doesNotMatch(immersive, /\.cinema-main \{\s*width: calc\(100% - var\(--movie-sidebar-width\)\)/);
  assert.match(immersive, /\.cinema-main \.filter-dock \{ inset-inline-start: var\(--movie-sidebar-width\); \}/);
  assert.match(immersive, /max-width: 1000px/);
  assert.doesNotMatch(css, /padding-left:236px/);
});
test('cinema and management routes share one persistent navigation frame', () => {
  const app = read('frontend/src/MovieWorkspace.vue');
  const immersive = read('frontend/src/immersive.css');
  assert.match(app, /<aside id="movie-navigation" class="movie-sidebar"/);
  assert.match(app, /<header class="topbar movie-workspace-header">/);
  assert.equal((app.match(/class="movie-sidebar"/g) || []).length, 1);
  assert.match(app, /workspace-nav-current/);
  assert.match(immersive, /\.movie-workspace-header \.workspace-brand \{ display: none; \}/);
});
test('filters live in a dock plus dialog drawer instead of a fixed panel', () => {
  const home = read('frontend/src/views/HomeView.vue');
  const drawer = read('frontend/src/components/CinemaDrawer.vue');
  assert.match(home, /<FilterDock/);
  assert.doesNotMatch(home, /picker-layout/);
  assert.match(drawer, /showModal\(\)/);
  assert.match(drawer, /aria-label/);
  assert.match(drawer, /@cancel\.prevent/);
});
