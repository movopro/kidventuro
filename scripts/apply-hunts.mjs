// The free scavenger hunt of each destination as readable text on its page (2026-12-23): 12 things to find, the landmarks, the local words and the facts,
// all from the product's own catalogue (catalog-*.js), so nothing is invented per page. Also titles the page for what people really search. Measured in Search Console 2026-10-15 .. 12-24:
// "activities / things to do / with kids" 449 impressions on 14 cities, "scavenger hunt" 58, 57 of them on Venice. So a page leads with the city, the kids and the things to do and names the free
// hunt second; a city in HUNT_FIRST leads with the hunt. (From 23.12 to 25.12 every title led with the hunt: that was against this very table.)
// Idempotent and marker-delimited; runs at the end of apply-conversion.mjs, so every regeneration keeps it.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIR = path.join(ROOT, 'destinations');
const START = '<!-- kv-hunt:start -->';
const END = '<!-- kv-hunt:end -->';
const esc = (s) => String(s).replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const unesc = (s) => String(s).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const joined = (list) => (list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list.join(''));

const context = { window: { KV_CITY: {}, KV_LANG: {} } };
vm.createContext(context);
for (const file of ['catalog-core.js', 'catalog-1.js', 'catalog-2.js', 'catalog-3.js', 'catalog-4.js', 'catalog-5.js', 'catalog-6.js', 'catalog-7.js']) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), context, { filename: file });
}
const { KV_CITY: cities, KV_LANG: languages } = context.window;

const HUNT_FIRST = new Set(['Venice']);
const fits = (list) => list.find((x) => x.length <= 62) || list.at(-1);
const fitsDescription = (list) => list.find((x) => x.length <= 158) || list.at(-1);

function section(name, city, sample) {
  const words = (city.lang === 'en' ? [] : languages[city.lang] || []).filter(([word, meaning]) => word !== meaning).slice(0, 4);
  return `${START}
      <section class="seo-copy" id="scavenger-hunt">
        <h2>${esc(name)} scavenger hunt for kids: ${city.hunt.length} things to find</h2>
        <p>A free list for the way: read it out and tick each thing when someone spots it in ${esc(name)}.</p>
        <ol class="seo-list">
          ${city.hunt.map((item) => `<li>${esc(cap(item))}</li>`).join('\n          ')}
        </ol>
${city.marks?.length ? `        <h3>Big sights to look out for</h3>\n        <p>${esc(joined(city.marks))}.</p>\n` : ''}${words.length ? `        <h3>Say it like a local</h3>\n        <p>${words.map(([word, meaning]) => `<b>${esc(word)}</b> (${esc(meaning)})`).join(' · ')}</p>\n` : ''}${city.facts?.length ? `        <h3>Did you know?</h3>\n        <ul class="seo-list">\n          ${city.facts.slice(0, 3).map((fact) => `<li>${esc(fact)}</li>`).join('\n          ')}\n        </ul>\n` : ''}        <p><a href="#get-pack">Get it as a printable ${esc(name)} pack with your child's name and age</a>${sample ? ` · <a href="${sample}" data-kv-sample download>free sample page (PDF)</a>` : ''}</p>
      </section>
      ${END}`;
}

let changed = 0;
for (const file of fs.readdirSync(DIR).filter((f) => f.endsWith('.html') && f !== 'index.html')) {
  const full = path.join(DIR, file);
  const raw = fs.readFileSync(full, 'utf8');
  const crlf = raw.includes('\r\n');
  let s = raw.replace(/\r\n/g, '\n');
  s = s.replace(new RegExp(`\\s*${START}[\\s\\S]*?${END}`, 'g'), '');
  const dest = s.match(/data-kv-quickbuy data-destination="([^"]+)"/);
  const name = dest ? unesc(dest[1]) : '';
  const city = cities[name];
  if (!city?.hunt?.length || !s.includes('<!-- kv-conversion:end -->')) continue;
  const sample = s.match(/href="(\/assets\/samples\/[^"]+-free-sample\.pdf)"/)?.[1];
  s = s.replace('<!-- kv-conversion:end -->', `<!-- kv-conversion:end -->\n      ${section(name, city, sample)}`);
  // only what the page really holds goes into its title and description
  const what = /Top things to do in/i.test(s) ? 'things to do' : 'activity ideas';
  const top = [...s.matchAll(/<h3>([^<]+?)\s*<small>\s*Ages/g)].map((m) => unesc(m[1]).trim()).slice(0, 2);
  const holds = [/rainy-day/i.test(s) ? 'rainy-day ideas, ' : '', /costs for a family|daily budget/i.test(s) ? 'costs, ' : ''].join('');
  const title = HUNT_FIRST.has(name) ? `${name} scavenger hunt for kids + things to do | Kidventuro`
    : fits([`${name} with kids: ${what} + free scavenger hunt | Kidventuro`, `${name} with kids: ${what} + free scavenger hunt`, `${name} with kids: ${what} and a free hunt`]);
  const description = HUNT_FIRST.has(name)
    ? `A free ${city.hunt.length}-point ${name} scavenger hunt for kids, with local words and facts, plus a printable ${name} activity pack made with your child's name.`
    : fitsDescription([top.length === 2 ? `Things to do in ${name} with kids: ${top.join(', ')} and more, ${holds}a free hunt and a printable pack.` : '', `${cap(what)} in ${name} with kids: a free ${city.hunt.length}-point scavenger hunt, big sights, local words and facts, plus a printable ${name} activity pack made with your child's name.`,
      `${cap(what)} in ${name} with kids: a free ${city.hunt.length}-point scavenger hunt, local words and facts, plus a printable ${name} pack with your child's name.`].filter(Boolean));
  s = s.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  s = s.replace(/(<meta name="description" content=")[^"]*(")/, (_, a, b) => `${a}${esc(description)}${b}`);
  s = s.replace(/(<meta (?:property|name)="(?:og|twitter):title" content=")[^"]*(")/g, (_, a, b) => `${a}${esc(title)}${b}`);
  s = s.replace(/(<meta (?:property|name)="(?:og|twitter):description" content=")[^"]*(")/g, (_, a, b) => `${a}${esc(description)}${b}`);
  fs.writeFileSync(full, crlf ? s.replace(/\n/g, '\r\n') : s);
  changed++;
}
console.log(`scavenger hunt written on ${changed} destination pages`);
