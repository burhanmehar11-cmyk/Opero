/**
 * Blog and comparison pages for operopro.app (built by scripts/site/build-site.mjs).
 *
 * Articles live in scripts/site/blog/posts/*.mjs as plain objects with a small Markdown body:
 *   ## / ### headings, paragraphs, - and 1. lists, **bold**, *italic*, `code`, [text](url),
 *   [[slug]] or [[slug|text]] internal links (checked at build time), | tables |,
 *   > callouts, and a line "!cta" for the app call-to-action box.
 *
 * Rules (docs/SEO.md): every fact about another product is dated and linked to its source,
 * no invented ratings, reviews, numbers or quotes, and comparisons say where the other
 * product is the better choice.
 */
import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

export const CATEGORIES = {
  compare: { name: 'Comparisons', blurb: 'Opero next to the invoice apps and accounting tools freelancers ask about — what each is best for, with sources.', path: '/compare/' },
  invoicing: { name: 'Invoicing guides', blurb: 'How to write, number, send and fix invoices — plainly explained.', path: '/blog/category/invoicing/' },
  quotes: { name: 'Quotes & estimates', blurb: 'Price jobs, write quotes clients say yes to and turn them into invoices.', path: '/blog/category/quotes/' },
  'get-paid': { name: 'Getting paid', blurb: 'Payment terms, reminders, deposits and payment links that bring money in sooner.', path: '/blog/category/get-paid/' },
  trades: { name: 'By trade', blurb: 'What to put on quotes and invoices in your line of work.', path: '/blog/category/trades/' },
  business: { name: 'Running your business', blurb: 'Pricing, cash flow, records and habits for one-person businesses.', path: '/blog/category/business/' },
  opero: { name: 'Using Opero', blurb: 'Get more out of the Opero app.', path: '/blog/category/opero/' },
};

export async function loadPosts() {
  const dir = join(here, 'posts');
  const files = readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort();
  const posts = [];
  for (const f of files) {
    const mod = await import(pathToFileURL(join(dir, f)).href);
    posts.push(...mod.default);
  }
  const seen = new Set();
  for (const p of posts) {
    if (seen.has(p.slug)) throw new Error(`Duplicate post slug: ${p.slug}`);
    seen.add(p.slug);
    if (!CATEGORIES[p.cat]) throw new Error(`${p.slug}: unknown category ${p.cat}`);
    for (const k of ['title', 'description', 'date', 'body']) if (!p[k]) throw new Error(`${p.slug}: missing ${k}`);
    if (p.description.length > 170) throw new Error(`${p.slug}: description is ${p.description.length} characters (max 170)`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.date)) throw new Error(`${p.slug}: date must be YYYY-MM-DD`);
  }
  // Newest first; on the same date, file order (cornerstone guides first in each file).
  return posts.map((p, i) => [p, i]).sort(([a, i], [b, j]) => (b.updated || b.date).localeCompare(a.updated || a.date) || i - j).map(([p]) => p);
}

export const postPath = (p) => (p.cat === 'compare' ? `/compare/${p.slug}/` : `/blog/${p.slug}/`);
export const postFile = (p) => `${postPath(p).slice(1)}index.html`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = (s) => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

/** Inline Markdown → HTML. `bySlug` resolves [[slug]] links; unknown slugs fail the build. */
function inline(text, bySlug, from) {
  let s = esc(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_, slug, label) => {
    const t = bySlug.get(slug);
    if (!t) throw new Error(`${from}: link to unknown post [[${slug}]]`);
    return `<a href="${postPath(t)}">${label ?? esc(t.title)}</a>`;
  });
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const ext = /^https?:\/\//.test(url) && !url.includes('operopro.app');
    return `<a href="${url}"${ext ? ' rel="noopener"' : ''}>${label}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  return s;
}

/** Block Markdown → { html, toc }. */
export function renderMarkdown(md, bySlug, from, ctaHtml) {
  const lines = md.replace(/\r/g, '').split('\n');
  const out = [];
  const toc = [];
  const ids = new Set();
  let i = 0;
  const para = [];
  const flush = () => {
    if (para.length) out.push(`<p>${inline(para.join(' '), bySlug, from)}</p>`);
    para.length = 0;
  };
  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { flush(); i++; continue; }
    if (line === '!cta') { flush(); out.push(ctaHtml); i++; continue; }
    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    if (h) {
      flush();
      const level = h[1].length;
      const html = inline(h[2], bySlug, from);
      let id = slugify(h[2]) || `s${i}`;
      while (ids.has(id)) id += '-2';
      ids.add(id);
      if (level === 2) toc.push({ id, html });
      out.push(`<h${level} id="${id}">${html}</h${level}>`);
      i++;
      continue;
    }
    if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      flush();
      const ordered = /^\d+\./.test(line);
      const items = [];
      while (i < lines.length && (ordered ? /^\d+\.\s+/ : /^[-*]\s+/).test(lines[i].trim())) {
        items.push(`<li>${inline(lines[i].trim().replace(/^([-*]|\d+\.)\s+/, ''), bySlug, from)}</li>`);
        i++;
      }
      out.push(`<${ordered ? 'ol' : 'ul'}>${items.join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    if (line.startsWith('|')) {
      flush();
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      const [head, ...body] = rows;
      out.push(`<div class="table-wrap"><table><thead><tr>${head.map((c) => `<th scope="col">${inline(c, bySlug, from)}</th>`).join('')}</tr></thead><tbody>${body
        .map((r) => `<tr>${r.map((c, j) => (j === 0 ? `<th scope="row">${inline(c, bySlug, from)}</th>` : `<td>${inline(c, bySlug, from)}</td>`)).join('')}</tr>`)
        .join('')}</tbody></table></div>`);
      continue;
    }
    if (line.startsWith('>')) {
      flush();
      const q = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) { q.push(lines[i].trim().replace(/^>\s?/, '')); i++; }
      out.push(`<div class="note">${q.map((x) => `<p>${inline(x, bySlug, from)}</p>`).join('')}</div>`);
      continue;
    }
    para.push(line);
    i++;
  }
  flush();
  return { html: out.join('\n'), toc };
}

const words = (md) => md.replace(/[#*|>`[\]()-]/g, ' ').split(/\s+/).filter(Boolean).length;
export const readMinutes = (p) => Math.max(2, Math.round(words(p.body) / 220));

const fmtDate = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/**
 * Builds every blog page. Returns { pages, feed } where pages use the site's page() shape
 * ({ file, title, description, body, nav, ld, ogType, published, modified }).
 */
export function buildBlog(posts, SITE, { playCta }) {
  const bySlug = new Map(posts.map((p) => [p.slug, p]));
  const origin = `https://${SITE.domain}`;
  const cta = `<aside class="post-cta"><div><p class="eyebrow">Opero for Android</p><h2>Say it. <span class="serif">Send it.</span> Get paid.</h2><p>Tell Opero what you agreed with a client. It drafts the quote or invoice with your logo and payment link, and you send the PDF on WhatsApp or email. Works offline, no account needed.</p></div><div class="post-cta-actions">${playCta}<a class="button ghost" href="/pricing.html">See pricing</a></div></aside>`;

  const card = (p) => `<a class="tool-card post-card" href="${postPath(p)}"><span class="num">${CATEGORIES[p.cat].name}</span><strong>${esc(p.title)}</strong><span>${esc(p.description)}</span><span class="go">${readMinutes(p)} min read →</span></a>`;

  const related = (p) => {
    const chosen = (p.related ?? []).map((s) => {
      const r = bySlug.get(s);
      if (!r) throw new Error(`${p.slug}: related post ${s} not found`);
      return r;
    });
    for (const r of posts) {
      if (chosen.length >= 3) break;
      if (r !== p && r.cat === p.cat && !chosen.includes(r)) chosen.push(r);
    }
    return chosen.slice(0, 3);
  };

  const crumbsLd = (items) => ({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${origin}${path}` })),
  });

  const pages = [];
  for (const p of posts) {
    const c = CATEGORIES[p.cat];
    const { html, toc } = renderMarkdown(p.body, bySlug, p.slug, cta);
    const crumbs = [['Home', '/'], [p.cat === 'compare' ? 'Compare' : 'Blog', p.cat === 'compare' ? '/compare/' : '/blog/'], ...(p.cat === 'compare' ? [] : [[c.name, c.path]])];
    const faq = p.faq?.length
      ? `<section class="post-faq tool-faq" aria-labelledby="faq"><h2 id="faq">Questions</h2>${p.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${inline(a, bySlug, p.slug)}</p></details>`).join('')}</section>`
      : '';
    const body = `
<article class="post">
  <header class="post-head wrap">
    <p class="crumbs">${crumbs.map(([n, h]) => `<a href="${h}">${n}</a>`).join(' <span aria-hidden="true">/</span> ')}</p>
    <h1>${esc(p.title)}</h1>
    <p class="lead">${esc(p.description)}</p>
    <p class="post-meta">By the Opero team · <time datetime="${p.updated || p.date}">${p.updated ? `Updated ${fmtDate(p.updated)}` : fmtDate(p.date)}</time> · ${readMinutes(p)} min read</p>
  </header>
  <div class="post-layout wrap">
    ${toc.length >= 3 ? `<nav class="toc" aria-label="On this page"><p class="eyebrow">On this page</p><ol>${toc.map((t) => `<li><a href="#${t.id}">${t.html}</a></li>`).join('')}${faq ? '<li><a href="#faq">Questions</a></li>' : ''}</ol></nav>` : '<div></div>'}
    <div class="post-body">
${html}
${faq}
${p.body.includes('!cta') ? '' : cta}
    </div>
  </div>
  <nav class="wrap post-related" aria-label="Related articles"><p class="eyebrow">Keep reading</p><div class="tool-hub compact">${related(p).map(card).join('')}</div></nav>
</article>`;
    const ld = [
      {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: p.title,
        description: p.description,
        datePublished: p.date,
        dateModified: p.updated || p.date,
        mainEntityOfPage: `${origin}${postPath(p)}`,
        image: `${origin}/assets/img/og.png`,
        author: { '@type': 'Organization', name: 'Opero', url: origin },
        publisher: { '@type': 'Organization', name: 'Opero', logo: { '@type': 'ImageObject', url: `${origin}/assets/img/app-icon.png` } },
      },
      crumbsLd([...crumbs, [p.title, postPath(p)]]),
      ...(p.faq?.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g, (_, s, l) => l ?? bySlug.get(s)?.title ?? s).replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*?/g, '') } })) }] : []),
    ];
    pages.push({ file: postFile(p), title: `${p.seoTitle || p.title} | Opero`, description: p.description, body, nav: p.cat === 'compare' ? 'compare' : 'blog', ld, ogType: 'article', published: p.date, modified: p.updated || p.date, lastmod: p.updated || p.date });
  }

  // Hubs
  const hub = ({ file, eyebrow, h1, lead, list, crumbs, nav, title, description }) => {
    const cats = Object.entries(CATEGORIES).filter(([, c]) => posts.some((p) => CATEGORIES[p.cat] === c));
    pages.push({
      file,
      title,
      description,
      nav,
      lastmod: list[0]?.updated || list[0]?.date,
      ld: [crumbsLd(crumbs), { '@context': 'https://schema.org', '@type': 'CollectionPage', name: h1.replace(/<[^>]+>/g, ''), description, url: `${origin}/${file.replace(/index\.html$/, '')}` }],
      body: `
<section class="hero simple tool-hero"><div class="wrap">
  <p class="crumbs">${crumbs.slice(0, -1).map(([n, h]) => `<a href="${h}">${n}</a>`).join(' <span aria-hidden="true">/</span> ')}</p>
  <p class="eyebrow">${eyebrow}</p>
  <h1>${h1}</h1>
  <p class="lead">${lead}</p>
  <nav class="chips" aria-label="Topics">${cats.map(([, c]) => `<a href="${c.path}"${`/${file.replace(/index\.html$/, '')}` === c.path ? ' aria-current="page"' : ''}>${c.name}</a>`).join('')}</nav>
</div></section>
<section style="padding-top:8px"><div class="wrap"><div class="tool-hub">${list.map(card).join('')}</div>${cta}</div></section>`,
    });
  };
  const nonCompare = posts.filter((p) => p.cat !== 'compare');
  hub({ file: 'blog/index.html', eyebrow: 'Opero blog', h1: 'Invoicing, quotes and <span class="serif">getting paid.</span>', lead: 'Practical guides for freelancers, tradespeople and one-person businesses — written by the team behind Opero.', list: nonCompare, crumbs: [['Home', '/'], ['Blog', '/blog/']], nav: 'blog', title: 'Blog — invoicing, quotes and getting paid for freelancers | Opero', description: 'Practical guides on writing invoices and quotes, payment terms, reminders, deposits and pricing for freelancers and small businesses.' });
  for (const [key, c] of Object.entries(CATEGORIES)) {
    const list = posts.filter((p) => p.cat === key);
    if (!list.length) continue;
    if (key === 'compare') {
      hub({ file: 'compare/index.html', eyebrow: 'Compare', h1: 'Opero <span class="serif">compared.</span>', lead: `${c.blurb} Prices change often — every figure is dated and linked to its source, so check before you buy.`, list, crumbs: [['Home', '/'], ['Compare', '/compare/']], nav: 'compare', title: 'Opero vs other invoice apps — honest comparisons | Opero', description: 'How Opero compares with Invoice Simple, Invoice2go, Zoho Invoice, Wave, FreshBooks, QuickBooks, Square, PayPal and more — with sources and who each is best for.' });
    } else {
      hub({ file: `${c.path.slice(1)}index.html`, eyebrow: 'Blog', h1: c.name, lead: c.blurb, list, crumbs: [['Home', '/'], ['Blog', '/blog/'], [c.name, c.path]], nav: 'blog', title: `${c.name} — Opero blog`, description: c.blurb });
    }
  }

  // RSS 2.0 feed (newest 50).
  const rfc = (d) => new Date(`${d}T09:00:00Z`).toUTCString();
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>Opero blog</title>
  <link>${origin}/blog/</link>
  <description>Invoicing, quotes and getting paid — guides for freelancers and small businesses.</description>
  <language>en</language>
  <atom:link href="${origin}/blog/feed.xml" rel="self" type="application/rss+xml"/>
${posts.slice(0, 50).map((p) => `  <item><title>${esc(p.title)}</title><link>${origin}${postPath(p)}</link><guid>${origin}${postPath(p)}</guid><pubDate>${rfc(p.date)}</pubDate><category>${esc(CATEGORIES[p.cat].name)}</category><description>${esc(p.description)}</description></item>`).join('\n')}
</channel>
</rss>
`;
  return { pages, feed, card };
}
