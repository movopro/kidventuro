// The free scavenger hunt of each destination as readable text on its page (2026-12-23): 12 things to find, the landmarks, the local words and the facts,
// all from the product's own catalogue (catalog-*.js), so nothing is invented per page. Also titles the page for what people search ("<City> scavenger hunt for kids").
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
  const title = `${name} scavenger hunt for kids + activity book | Kidventuro`;
  const description = `A free ${city.hunt.length}-point ${name} scavenger hunt for kids, with local words and facts, plus a printable ${name} activity pack made with your child's name.`;
  s = s.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  s = s.replace(/(<meta name="description" content=")[^"]*(")/, `$1${esc(description)}$2`);
  fs.writeFileSync(full, crlf ? s.replace(/\n/g, '\r\n') : s);
  changed++;
}
console.log(`scavenger hunt written on ${changed} destination pages`);
