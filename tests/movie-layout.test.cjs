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
  assert.match(app, /cinema: store\.user && cinema/);
  assert.match(app, /v-if="store\.user && !cinema"/);
  assert.match(immersive, /\.movie-workspace\.cinema \{ padding-left: 0; \}/);
  assert.doesNotMatch(css, /padding-left:236px/);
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
