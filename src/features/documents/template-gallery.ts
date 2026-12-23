import { brandColors } from '@/theme/palette';
import { DOCUMENT_SECONDS } from '@/theme/document-colors';

import { escapeHtml } from './pdf-html';

export interface GalleryCard {
  id: string;
  name: string;
  pro: boolean;
  /** Full document HTML rendered with this template. */
  html: string;
}

/**
 * One page that shows many template previews (one WebView instead of one per card).
 * Messages: "pick:<id>", "index:<n>" (carousel position), "more".
 */
export function templateGalleryHtml(opts: { mode: 'carousel' | 'grid'; cards: GalleryCard[]; selected: string | null; moreCard?: boolean; colors: { background: string; text: string } }): string {
  const { mode, cards, selected, moreCard = false } = opts;
  const bg = opts.colors.background;
  const text = opts.colors.text;
  const card = (c: GalleryCard, i: number) => `
    <button class="card${c.id === selected ? ' on' : ''}" data-id="${escapeHtml(c.id)}" data-i="${i}" aria-label="${escapeHtml(`${c.name} template${c.pro ? ', Pro' : ''}${c.id === selected ? ', selected' : ''}`)}">
      <div class="paper"><iframe tabindex="-1" aria-hidden="true" scrolling="no" srcdoc="${escapeHtml(c.html)}"></iframe></div>
      ${c.pro ? '<span class="pro">PRO</span>' : ''}
      ${c.id === selected ? '<span class="tick">✓</span>' : ''}
      ${mode === 'grid' ? `<span class="name">${escapeHtml(c.name)}</span>` : ''}
    </button>`;
  const more = moreCard
    ? `<button class="card more" data-more="1" data-i="${cards.length}" aria-label="See all templates"><div class="paper blur">${cards[1] ? `<iframe tabindex="-1" aria-hidden="true" scrolling="no" srcdoc="${escapeHtml(cards[1].html)}"></iframe>` : ''}</div><span class="more-in"><b>More templates</b><i>→</i></span></button>`
    : '';
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1"/>
<style>
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  html, body { margin: 0; background: ${bg}; color: ${text}; font-family: -apple-system, Roboto, Arial, sans-serif; overflow-x: hidden; }
  .card { position: relative; display: block; border: 0; padding: 0; background: none; cursor: pointer; text-align: left; transition: transform .18s ease; }
  .card:active { transform: scale(.97); }
  .paper { position: relative; width: 100%; aspect-ratio: 640 / 860; background: #FFFFFF; border-radius: 10px; overflow: hidden; box-shadow: 0 6px 18px rgba(11, 27, 58, .14); border: 2px solid transparent; }
  .card.on .paper { border-color: ${brandColors.cobalt}; box-shadow: 0 0 0 3px ${brandColors.sky}, 0 10px 24px rgba(31, 77, 255, .25); }
  iframe { position: absolute; left: 0; top: 0; width: 640px; height: 860px; border: 0; transform-origin: 0 0; pointer-events: none; }
  .pro { position: absolute; top: 8px; right: 8px; background: ${DOCUMENT_SECONDS.gold}; color: ${brandColors.navy}; font-weight: 800; font-size: 11px; letter-spacing: .5px; padding: 3px 8px; border-radius: 999px; }
  .tick { position: absolute; top: 8px; left: 8px; width: 24px; height: 24px; border-radius: 12px; background: ${brandColors.cobalt}; color: #FFFFFF; font-weight: 800; display: flex; align-items: center; justify-content: center; font-size: 14px; }
  .name { display: block; margin-top: 8px; font-size: 14px; font-weight: 600; color: ${text}; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px 14px; padding: 12px 16px 32px; }
  .row { display: flex; gap: 16px; overflow-x: auto; scroll-snap-type: x mandatory; padding: 18px 11vw 26px; scrollbar-width: none; }
  .row::-webkit-scrollbar { display: none; }
  .row .card { flex: 0 0 78vw; scroll-snap-align: center; transform: scale(.94); transition: transform .25s ease; }
  .row .card.mid { transform: scale(1); }
  .blur iframe { filter: blur(3px); opacity: .55; }
  .more-in { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; color: ${brandColors.cobalt}; font-size: 18px; }
  .more-in i { font-style: normal; width: 48px; height: 48px; border-radius: 24px; background: ${brandColors.cobalt}; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 22px; }
</style></head><body>
<div class="${mode === 'grid' ? 'grid' : 'row'}" id="list">${cards.map(card).join('')}${more}</div>
<script>
  var post = function (m) { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(m); };
  var scale = function () {
    document.querySelectorAll('.paper').forEach(function (p) { var f = p.querySelector('iframe'); if (f) f.style.transform = 'scale(' + (p.clientWidth / 640) + ')'; });
  };
  window.addEventListener('resize', scale); scale(); setTimeout(scale, 60);
  document.querySelectorAll('.card').forEach(function (c) {
    c.addEventListener('click', function () {
      if (c.dataset.more) return post('more');
      ${mode === 'carousel' ? `var list = document.getElementById('list'); if (!c.classList.contains('mid')) { c.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); return; }` : ''}
      post('pick:' + c.dataset.id);
    });
  });
  ${mode === 'carousel' ? `
  var list = document.getElementById('list'), last = -1;
  var mid = function () {
    var center = list.scrollLeft + list.clientWidth / 2, best = 0, d = 1e9;
    list.querySelectorAll('.card').forEach(function (c, i) { var cc = c.offsetLeft + c.clientWidth / 2; var dd = Math.abs(cc - center); if (dd < d) { d = dd; best = i; } });
    list.querySelectorAll('.card').forEach(function (c, i) { c.classList.toggle('mid', i === best); });
    if (best !== last) { last = best; post('index:' + best); }
  };
  list.addEventListener('scroll', function () { window.requestAnimationFrame(mid); }, { passive: true });
  var sel = list.querySelector('.card.on'); if (sel) list.scrollLeft = sel.offsetLeft - (list.clientWidth - sel.clientWidth) / 2;
  mid();` : ''}
</script></body></html>`;
}
