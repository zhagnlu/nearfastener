import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { catalogPages, productsForCategory } from '../scripts/catalog.mjs';
import { rfqContext } from '../scripts/catalog-detail.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const catalog = JSON.parse(await readFile(new URL('../content/catalog.json', import.meta.url), 'utf8'));
const routes = JSON.parse(await readFile(new URL('../content/routes.json', import.meta.url), 'utf8'));
const id = 'hex-socket-countersunk-screw';
const product = catalog.products.find((item) => item.id === id);

test('both classification paths reach one generated product and its standard', () => {
  const pages = catalogPages(catalog, routes);
  assert.match(pages.get('/products').html, /href="\/products\/screws"/);
  for (const category of ['screws', 'countersunk-screws', 'hex-socket-screws']) {
    assert.equal(productsForCategory(catalog, category).filter((item) => item.id === id).length, 1);
    assert.ok(pages.get(`/products/${category}`).html.includes(`href="${product.path}"`));
  }
  const detail = pages.get(product.path).html;
  assert.match(detail, /action="\/rfq" method="get"/);
  assert.match(detail, /name="product_id" value="hex-socket-countersunk-screw"/);
  assert.match(detail, /name="length_unit" value="mm"/);
  assert.match(detail, /href="\/standards\/iso-10642"/);
  assert.ok(pages.get('/standards/iso-10642').html.includes(`href="${product.path}"`));
  assert.match(rfqContext(catalog), /data-rfq-product-id="hex-socket-countersunk-screw"/);
});

test('generated details reject missing or invalid standard references', () => {
  const broken = structuredClone(catalog);
  broken.products.find((item) => item.id === id).standardId = 'unknown';
  assert.throws(() => catalogPages(broken, routes), /Unknown standard/);
  broken.products.find((item) => item.id === id).standardId = 'iso-10642';
  broken.standards[0].sourceUrl = 'javascript:alert(1)';
  assert.throws(() => catalogPages(broken, routes), /Invalid standard source/);
});

test('unpublishing a generated product removes its detail and unreferenced standard', () => {
  const draft = structuredClone(catalog);
  draft.products.find((item) => item.id === id).status = 'draft';
  const pages = catalogPages(draft, routes);
  assert.equal(pages.has(product.path), false);
  assert.equal(pages.has('/standards/iso-10642'), false);
  assert.ok(!rfqContext(draft).includes(`data-rfq-product-id="${id}"`));
});

test('static RFQ uses its canonical directory and retains an offline file fallback', async () => {
  const path = resolve(root, 'static-site', 'en', product.path.slice(1), 'index.html');
  const html = await readFile(path, 'utf8');
  const action = html.match(/<form[^>]*action="([^"]+)"[^>]*data-product-request/)[1];
  assert.ok(!action.startsWith('/'), 'Offline form action must be relative');
  const url = new URL(action, `https://www.nearfastener.com/en${product.path}/`);
  assert.equal(url.pathname, '/en/rfq/');
  const offline = html.match(/<form[^>]*data-offline-action="([^"]+)"[^>]*>/)[1];
  const rfq = await readFile(resolve(dirname(path), offline), 'utf8');
  assert.match(rfq, /data-preview-form="rfq"/);
  assert.ok(rfq.includes(`data-rfq-product-id="${id}"`));
});

test('all product layouts put the title before the image and specifications before the quote form', async () => {
  for (const item of catalog.products.filter((item) => item.status === 'published')) {
    const html = await readFile(resolve(root, 'content/pages', routes[item.path].file), 'utf8');
    const sections = ['class="sc-heading"', '<h1>', 'class="sc-media"', 'class="sc-config"', 'class="sc-review"',
      item.detail ? 'class="product-specs"' : '<table', 'data-product-config'];
    let previous = -1;
    for (const section of sections) {
      const index = html.indexOf(section);
      assert.ok(index > previous, `${item.id}: missing or misplaced ${section}`);
      previous = index;
    }
    assert.equal(html.match(/<h1>/g)?.length, 1, item.id);
  }
});

test('all product pages carry identity and specification fields into RFQ', async () => {
  for (const item of catalog.products.filter((item) => item.status === 'published')) {
    const html = await readFile(resolve(root, 'content/pages', routes[item.path].file), 'utf8');
    assert.equal((html.match(/data-product-request/g) ?? []).length, 1, item.id);
    assert.ok(html.includes(`name="product_id" value="${item.id}"`), item.id);
    const common = ['diameter', 'material', 'property_class', 'surface_treatment', 'quantity'];
    const dimensions = item.selection.shape === 'taper' ? ['bore','side','thin','thick']
      : item.id.includes('washer') ? ['bore','outside','thickness']
      : item.id.includes('nut') ? ['height','thread_pitch']
      : item.id === 'shoulder-screw' ? ['shoulder_d','shoulder_l','thread_pitch']
      : ['length'];
    for (const name of [...common, ...dimensions]) assert.ok(html.includes(`name="${name}"`), `${item.id}/${name}`);
    assert.equal(html.includes('name="length"'), dimensions.includes('length'), item.id);
    assert.equal(html.includes('name="thread_type"'), !!item.selection.thread, item.id);
    assert.equal(html.includes('name="length_unit" value="in"'), item.id.includes('astm'), item.id);
    if (item.id.includes('washer')) assert.ok(!html.includes('name="thread_pitch"'));
    assert.match(html, /class="sc-drawing"/);
  }
});

test('size shortcuts are restricted to the matching product and thread group', () => {
  const pages = catalogPages(catalog, routes);
  const detail = id => pages.get('/product/' + id).html;
  assert.match(detail('socket-cap-screw'), /data-size="M48" data-threads="partial"/);
  assert.match(detail('socket-cap-screw'), /data-size="M6" data-threads="full partial"/);
  assert.match(detail('self-tapping-screw'), /data-size="ST4.2"/);
  assert.doesNotMatch(detail('hex-head-drilling-screw'), /data-size="M/);
  assert.doesNotMatch(detail('square-head-bolt'), /data-size=/);
  assert.doesNotMatch(detail('din-933-hex-bolt'), /value="partial"/);
  assert.match(detail('din-933-hex-bolt'), /name="thread_type" value="full"/);
});

test('specialty products expose their own dimensions and retain nominal sizes', () => {
  const pages = catalogPages(catalog, routes);
  const fields = {
    'wing-nut': 'span', 'cap-nut': 'depth', 'square-nut': 'flats', 'square-weld-nut': 'panel',
    'rivet-nut': 'panel', 't-slot-nut': 'slot', 'all-metal-lock-nut': 'flats',
    'large-flat-washer': 'outside', 'small-flat-washer': 'outside', 'square-taper-washer': 'thick',
    'external-tooth-washer': 'bore', 'tab-washer': 'thickness', 'pan-head-sems-screw': 'spring_od',
    'hex-head-sems-bolt': 'flat_od', 'socket-head-sems-screw': 'spring_od',
  };
  for (const [id,field] of Object.entries(fields)) {
    const html = pages.get('/product/' + id).html;
    assert.ok(html.includes(`name="${field}"`), id);
    assert.match(html, /data-size=/);
    assert.doesNotMatch(html, /yzsdls|668erp/);
    if (id.includes('washer')) assert.doesNotMatch(html, /data-size="M/);
  }
});

test('catalog expansion uses distinct drawings and preserves diameter conventions', () => {
  const pages = catalogPages(catalog, routes);
  const examples = {
    'hex-jam-nut': 'M5', 'hex-weld-nut': 'M4', 'cage-nut': 'M3', 'round-slotted-nut': 'M25',
    'nylon-flange-lock-nut': 'M6', 'metal-flange-lock-nut': 'M5', 'wing-screw': 'M4',
    'phillips-truss-screw': 'M3', 'flanged-button-screw': 'M5', 'pan-head-drilling-screw': 'ST4.2',
    'internal-tooth-washer': '5', 'wave-washer': '14',
  };
  const drawings = new Set();
  for (const [id, size] of Object.entries(examples)) {
    const html = pages.get('/product/' + id).html;
    assert.ok(html.includes(`data-size="${size}"`), id);
    const item = catalog.products.find(p => p.id === id);
    const references = item.detail.specifications.find(([label]) => label === 'Reference sizes');
    assert.equal(references[1], item.selection.diameters.any.join(' · '), id);
    drawings.add(html.match(/<svg[^>]*>[\s\S]*?<\/svg>/)[0]);
    assert.doesNotMatch(html, /yzsdls|668erp/);
  }
  assert.equal(drawings.size, Object.keys(examples).length);
  assert.doesNotMatch(pages.get('/product/pan-head-drilling-screw').html, /data-size="M|name="thread_pitch"/);
});

test('variant input has a matching RFQ label for each configured product', async () => {
  const context = rfqContext(catalog);
  for (const item of catalog.products.filter(p => p.status === 'published' && p.selection.requestLabel)) {
    const html = await readFile(resolve(root, 'content/pages', routes[item.path].file), 'utf8');
    assert.ok(html.includes(`<span>${item.selection.requestLabel}</span><input name="variant"`), item.id);
    const link = context.split(`data-rfq-product-id="${item.id}"`)[1].split('>')[0];
    assert.ok(link.includes(`data-variant-label="${item.selection.requestLabel}"`), item.id);
  }
});
