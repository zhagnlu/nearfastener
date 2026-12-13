import sharp from 'sharp';
import { analyticsHead } from './analytics.mjs';
import { buildSeo } from './build-seo.mjs';
import { pageSeo, seoHead, siteOrigin } from './seo.mjs';
import { buildLocales, readCatalog } from './build-locales.mjs';
import { languages, localizedPath, languageMenu, localizeHtml, resolveLocalizedPath, translator, interactionMessages, escapeHtml, messageKeys } from './localization.mjs';
import { buildCatalog } from './build-catalog.mjs';
import { buildResources } from './build-resources.mjs';
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = join(root, 'static-site');
const read = async file => JSON.parse(await readFile(join(root, file), 'utf8'));
const site = await read('content/site.json');
// Validate before running generators or replacing an existing static export.
// Development can omit the origin; a publishable export must contain SEO URLs.
if (!siteOrigin(site)) throw new Error('Set content/site.json.url to the confirmed HTTPS production origin before exporting the static website.');
await buildCatalog();
await buildResources();
await buildSeo();
await buildLocales();
const catalog = await read('content/catalog.json');
const routes = await read('content/routes.json');
const header = await readFile(join(root, 'content/header.html'), 'utf8');
const footer = await readFile(join(root, 'content/footer.html'), 'utf8');
const behavior = await readFile(join(root, 'public/site.js'), 'utf8');
const messages = messageKeys(behavior);
// The export is entirely generated. Remove obsolete English pages and runtime language packs too.
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const file of ['assets', 'site.css', 'replica.css', 'site.js', 'analytics.js', 'robots.txt']) await cp(join(root, 'public', file), join(out, file), { recursive: true });
await cp(join(root, 'public/sitemap.xml'), join(out, 'sitemap.xml'));
const dimensions = new Map();
const set = (node, name, value) => { const attr = node.attrs.find(attr => attr.name === name); if (attr) attr.value = value; else node.attrs.push({ name, value }); };
for (const [route, meta] of Object.entries(routes)) {
  const body = await readFile(join(root, 'content/pages', meta.file), 'utf8');
  const source = header + body + footer;
  for (const [, path] of source.matchAll(/<img\b[^>]*\bsrc="(\/assets\/[^"?#]+)"/g)) {
    if (!dimensions.has(path)) {
      const { width, height } = await sharp(join(root, 'public', path)).metadata();
      dimensions.set(path, { width, height });
    }
  }
  for (const language of languages) {
    const dictionary = await readCatalog(language);
    const pagePath = localizedPath(route, language);
    const outputFile = join(out, pagePath, 'index.html');
    const directory = dirname(outputFile);
    const local = absolute => relative(directory, join(out, absolute.slice(1))) || '.';
    const withLanguages = source.replace(/<button\b/, languageMenu(route, language, dictionary) + '<button');
    const markup = localizeHtml(withLanguages, language, node => {
      const attrs = node.attrs;
      if (node.tagName === 'img') {
        const image = dimensions.get(attrs.find(attr => attr.name === 'src')?.value);
        if (image) for (const key of ['width', 'height']) if (!attrs.some(attr => attr.name === key)) set(node, key, String(image[key]));
      }
      if (node.tagName === 'input' && attrs.some(attr => attr.name === 'data-request-language')) set(node, 'value', language);
      const targetLanguage = attrs.find(attr => attr.name === 'data-language-code')?.value;
      const sourceSet = attrs.find(attr => attr.name === 'srcset');
      if (sourceSet) sourceSet.value = sourceSet.value.split(',').map(candidate => {
        const [source, descriptor] = candidate.trim().split(/\s+/);
        return `${source.startsWith('/') ? local(source) : source}${descriptor ? ` ${descriptor}` : ''}`;
      }).join(', ');
      for (const attr of attrs.filter(attr => ['href', 'src', 'action'].includes(attr.name) && /^\/(?!\/)/.test(attr.value))) {
        const url = new URL(attr.value, 'https://local.invalid');
        const resolved = resolveLocalizedPath(url.pathname);
        if ((attr.name === 'href' || attr.name === 'action') && routes[resolved.path]) {
          if (!targetLanguage) set(node, 'data-route', resolved.path);
          const destination = localizedPath(resolved.path, targetLanguage ?? language);
          set(node, `data-offline-${attr.name}`, `${local(destination + 'index.html')}${url.search}${url.hash}`);
          attr.value = `${local(destination).replace(/\/$/, '')}/${url.search}${url.hash}`;
        } else attr.value = `${local(url.pathname)}${url.search}${url.hash}`;
      }
    });
    const seo = pageSeo(route, meta, catalog, site, routes, language);
    const html = `<!DOCTYPE html>\n<html lang="${language}" dir="${language === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(seo.title)}</title><meta name="description" content="${escapeHtml(seo.description)}">${seoHead(seo)}<link rel="icon" type="image/png" href="${local('/assets/brand/nearfastener_flag_transparent.png')}"><link rel="stylesheet" href="${local('/site.css')}"><link rel="stylesheet" href="${local('/replica.css')}">${analyticsHead(site, local('/analytics.js'))}<script defer src="${local('/site.js')}"></script></head><body data-static-language="${language}"><a class="skip-link" href="#main-content">${escapeHtml(translator(language)('Skip to content'))}</a><div class="site-shell" data-page-path="${route}">${markup}</div>${interactionMessages(dictionary, messages)}</body></html>\n`;
    await mkdir(directory, { recursive: true });
    await writeFile(outputFile, html);
  }
}
for (const language of languages) {
  const dictionary = await readCatalog(language);
  await writeFile(join(out, language.toLowerCase(), '404.html'), `<!DOCTYPE html><html lang="${language}" dir="${language === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>404</title></head><body><h1>404</h1><a href="/${language.toLowerCase()}/">${escapeHtml(dictionary['Home'] || 'Home')}</a></body></html>`);
}
// Old page files provide browser redirects on the existing static host.
for (const route of Object.keys(routes)) {
  const file = join(out, route.slice(1), 'index.html');
  const target = relative(dirname(file), join(out, localizedPath(route, 'en'), 'index.html'));
  await mkdir(dirname(file), { recursive: true });
  const paths = Object.fromEntries(languages.map(code => [
    code.toLowerCase(), relative(dirname(file), join(out, localizedPath(route, code), 'index.html')),
  ]));
  // Redirect before the first paint. Keep the refresh fallback for script-free browsers.
  await writeFile(file, `<!DOCTYPE html><html lang="en"><head>
<meta charset="utf-8"><meta name="robots" content="noindex"><title>Near Fastener</title>
<script>
const paths = ${JSON.stringify(paths)};
const query = new URLSearchParams(location.search);
const code = (query.get('lang') || 'en').toLowerCase();
query.delete('lang');
const path = Object.hasOwn(paths, code) ? paths[code] : paths.en;
const destination = location.protocol === 'file:' ? path : path.replace(/index[.]html$/, '');
location.replace(destination + (query.size ? '?' + query : '') + location.hash);
</script>
<noscript><meta http-equiv="refresh" content="0;url=${target}"></noscript>
</head><body></body></html>`);
}
await writeFile(join(out, '404.html'), '<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex"><title>404</title><h1>404</h1>');
console.log(`Exported ${Object.keys(routes).length * languages.length} language pages to ${out}`);
