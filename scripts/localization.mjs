import { parseFragment, serialize } from 'parse5';
import en from '../content/locales/en.json' with { type: 'json' };
import zh from '../content/locales/zh-CN.json' with { type: 'json' };
import es from '../content/locales/es.json' with { type: 'json' };
import fr from '../content/locales/fr.json' with { type: 'json' };
import de from '../content/locales/de.json' with { type: 'json' };
import pt from '../content/locales/pt.json' with { type: 'json' };
import ru from '../content/locales/ru.json' with { type: 'json' };
import ar from '../content/locales/ar.json' with { type: 'json' };
import ja from '../content/locales/ja.json' with { type: 'json' };

const dictionaries = { en, 'zh-CN': zh, es, fr, de, pt, ru, ar, ja };
export const translator = (language = 'en') => (text) => dictionaries[language]?.[text] ?? text;
export const languages = ['en', 'zh-CN', 'es', 'fr', 'de', 'pt', 'ru', 'ar', 'ja'];
export const languageNames = ['English', '简体中文', 'Español', 'Français', 'Deutsch', 'Português', 'Русский', 'العربية', '日本語'];
export const escapeHtml = (s) => String(s).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
export const decodeHtml = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, e) => e.startsWith('#x') ? String.fromCodePoint(parseInt(e.slice(2), 16)) : e.startsWith('#') ? String.fromCodePoint(Number(e.slice(1))) : ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0'}[e.toLowerCase()]));
export function splitLocalePath(pathname) {
  const clean = pathname.replace(/\/index\.html$/, '').replace(/\/+$/, '') || '/';
  const parts = clean.split('/');
  const language = languages.find(code => code.toLowerCase() === parts[1]?.toLowerCase());
  return { language, path: language ? '/' + parts.slice(2).join('/') : clean };
}
export function localizedPath(path, language = 'en') {
  const [, pathname, suffix] = path.match(/^([^?#]*)(.*)$/);
  const bare = splitLocalePath(pathname).path;
  return `/${language.toLowerCase()}${bare === '/' ? '/' : bare + '/'}${suffix}`;
}
export function resolvePageRequest(pathname, search, routes) {
  const { language, path } = splitLocalePath(pathname);
  if (!routes[path]) return null;
  const params = new URLSearchParams(search);
  const legacy = languages.find(code => code.toLowerCase() === params.get('lang')?.toLowerCase());
  const code = language || legacy || 'en';
  const canonical = localizedPath(path, code);
  const hadLang = params.has('lang');
  params.delete('lang');
  const query = hadLang ? params.toString() : String(search || '').replace(/^\?/, '');
  return { language: code, path, canonical, redirect: pathname !== canonical || hadLang ? canonical + (query ? '?' + query : '') : null };
}
export const translate = (text, dictionary) => dictionary[text] || text;
export function languageMenu(path, language, dictionary) {
  return `<div class="language-switcher"><details class="language-menu"><summary>${languageNames[languages.indexOf(language)]}</summary><nav aria-label="${escapeHtml(translate('Language', dictionary))}">${languages.map((code, index) => `<a data-language-code="${code}" data-language="${code}" lang="${code}" hreflang="${code}" href="${localizedPath(path, code)}"${code === language ? ' aria-current="page"' : ''}>${languageNames[index]}</a>`).join('')}</nav></details></div>`;
}
export function renderFragments(header, body, footer, path, language, dictionary, routes) {
  const markup = localizeHtml(header + body + footer, language, node => {
    for (const attr of [...node.attrs]) {
      if (!['href', 'action'].includes(attr.name)) continue;
      const [path] = attr.value.split(/[?#]/);
      if (routes[path]) {
        node.attrs.push({ name: "data-route", value: path });
        attr.value = localizedPath(attr.value, language);
      }
    }
  }, text => translate(text, dictionary));
  // Place the ordinary link menu before the existing mobile toggle.
  return markup.replace(/<button\b/, languageMenu(path, language, dictionary) + '<button');
}
export function interactionMessages(dictionary, keys) {
  return `<div hidden id="site-messages">${keys.map(key => `<span data-source="${escapeHtml(key)}">${escapeHtml(translate(key, dictionary))}</span>`).join('')}</div>`;
}
export function messageKeys(behavior) {
  return [...new Set(['Toggle menu', 'Close menu', 'Request a Quote', 'Contact Us', ...[...behavior.matchAll(/\bt\('([^']+)'\)|showFeedback\('([^']+)'\)|validationMessage = '([^']+)'/g)].map(match => match[1] || match[2] || match[3])])];
}
export const resolveLocalizedPath = splitLocalePath;
// Parse text and attributes as HTML so entities, URLs, form values and scripts remain intact.
export function localizeHtml(html, language = 'en', transform, t = translator(language)) {
  const fragment = parseFragment(html);
  function visit(node, ignored = false) {
    const attrs = node.attrs ?? [];
    const skip = ignored || ['script', 'style', 'textarea'].includes(node.tagName) || attrs.some(attr => attr.name === 'data-no-translate');
    if (node.nodeName === '#text' && !skip) {
      const text = node.value.trim();
      if (text) node.value = node.value.replace(text, () => t(text));
    }
    if (!skip) for (const attr of attrs) if (['alt', 'title', 'placeholder', 'aria-label', 'data-product-title', 'data-variant-label'].includes(attr.name)) attr.value = t(attr.value);
    if (node.tagName) transform?.(node);
    for (const child of node.childNodes ?? []) visit(child, skip);
  }
  visit(fragment);
  return serialize(fragment);
}
