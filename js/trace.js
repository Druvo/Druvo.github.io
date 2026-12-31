const bar = document.querySelector('.filterbar');
const buttons = document.querySelectorAll('[data-skill]');
function filter(skill) {
  let n = 0;
  document.querySelectorAll('.project').forEach(p => {
    const hit = !skill || p.dataset.tech.split('|').includes(skill);
    p.classList.toggle('off', !hit);
    if (skill && hit) n++;
  });
  // hide employers and headings that have nothing left to show
  const empty = el => !el.querySelector('.project:not(.off)');
  document.querySelectorAll('.span').forEach(el => el.classList.toggle('off', empty(el)));
  const also = document.querySelector('.also');
  also.classList.toggle('off', empty(also));
  also.previousElementSibling.classList.toggle('off', empty(also));
  buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.skill === skill));
  bar.hidden = !skill;
  if (skill) {
    bar.firstElementChild.textContent = `${skill}: ${n} project${n === 1 ? '' : 's'}`;
    document.getElementById('experience').scrollIntoView();
  }
  // keep the choice in the address, so a filtered view can be shared
  const url = new URL(location.href);
  if (skill) { url.searchParams.set('skill', skill); url.hash = ''; }
  else url.searchParams.delete('skill');
  history.replaceState(null, '', url);
}
buttons.forEach(b => b.onclick = () => filter(b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.skill));
bar.querySelector('.clear').onclick = () => filter(null);
const copy = bar.querySelector('.copy');
copy.onclick = async () => {
  try { await navigator.clipboard.writeText(location.href); copy.textContent = 'Copied'; }
  catch { copy.textContent = 'Copy it from the address bar'; }
  setTimeout(() => { copy.textContent = 'Copy link'; }, 2000);
};
const asked = new URLSearchParams(location.search).get('skill');
const match = [...buttons].find(b => b.dataset.skill.toLowerCase() === asked?.toLowerCase());
if (match) filter(match.dataset.skill);

// Career chart: positions come from data-from / data-to; an empty data-to means "still there".
function drawTimeline(now = new Date()) {
  const month = v => { const [y, m] = v.split('-').map(Number); return y * 12 + m - 1; };
  const current = now.getFullYear() * 12 + now.getMonth();
  const lanes = [...document.querySelectorAll('.lanes a[data-from]')];
  const first = Math.min(...lanes.map(a => Math.floor(month(a.dataset.from) / 12)));
  const count = now.getFullYear() - first + 1;
  lanes.forEach(a => {
    const from = month(a.dataset.from), to = a.dataset.to ? month(a.dataset.to) : current;
    a.style.left = `${(from - first * 12) / (count * 12) * 100}%`;
    a.style.width = `${(to - from + 1) / (count * 12) * 100}%`;
  });
  const chart = document.querySelector('.minitrace');
  chart.style.setProperty('--years', count);
  chart.style.setProperty('--step', `${100 / count}%`);
  chart.querySelector('.years').replaceChildren(...Array.from({ length: count }, (_, i) =>
    Object.assign(document.createElement('span'), { textContent: first + i })));
}
drawTimeline();

// Live star counts; the number written in the page stays if GitHub is unreachable or rate limited.
document.querySelectorAll('[data-stars]').forEach(async el => {
  try {
    const res = await fetch(`https://api.github.com/repos/${el.dataset.stars}`);
    if (!res.ok) return;
    const n = (await res.json()).stargazers_count;
    if (Number.isInteger(n)) el.firstChild.textContent = el.firstChild.textContent.replace(/^\d+/, n);
  } catch { /* keep the written number */ }
});

// Durations of ongoing roles keep counting between nightly builds. Both end months count.
function updateDurations(now = new Date()) {
  const month = v => { if (!v) return now.getFullYear() * 12 + now.getMonth(); const [y, m] = v.split('-').map(Number); return y * 12 + m - 1; };
  const text = n => {
    const y = Math.floor(n / 12), m = n % 12, unit = (v, u) => `${v} ${u}${v === 1 ? '' : 's'}`;
    return [y && unit(y, 'yr'), (m || !y) && unit(m, 'mo')].filter(Boolean).join(' ');
  };
  document.querySelectorAll('span[data-from]').forEach(el => {
    el.textContent = text(month(el.dataset.to) - month(el.dataset.from) + 1);
  });
  document.querySelectorAll('[data-ranges]').forEach(el => {
    const seen = new Set();
    el.dataset.ranges.split(',').forEach(r => {
      const [from, to] = r.split(':');
      for (let i = month(from); i <= month(to); i++) seen.add(i);
    });
    el.textContent = text(seen.size);
  });
}
updateDurations();

// Career chart details: hover or focus a bar to see the role, click it to go to its projects.
const peek = document.querySelector('.job-peek');
const lanes = [...document.querySelectorAll('.lanes a[data-from]')];
function showJob(lane) {
  const job = document.querySelector(lane.hash);
  const [role, ...rest] = [...job.querySelectorAll('.who p')].map(p => p.textContent);
  const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
  const list = document.createElement('ul');
  job.querySelectorAll('.project h4').forEach(h => list.append(make('li', h.firstChild.textContent.trim())));
  peek.replaceChildren(make('strong', job.querySelector('h3').textContent), make('p', [role, ...rest].join(' · ')), list);
  peek.className = `job-peek ${lane.hash.slice(1)}`;
  peek.hidden = false;
  lanes.forEach(a => a.classList.toggle('picked', a === lane));
}
lanes.forEach(lane => {
  lane.classList.toggle('ongoing', !lane.dataset.to);
  lane.addEventListener('pointerenter', () => showJob(lane));
  lane.addEventListener('focus', () => showJob(lane));
  lane.addEventListener('click', () => {
    showJob(lane);
    filter(null); // a skill filter may be hiding this employer
    const job = document.querySelector(lane.hash);
    job.classList.remove('flash');
    void job.offsetWidth; // restart the highlight
    job.classList.add('flash');
  });
});
const present = lanes.find(a => !a.dataset.to) || lanes.at(-1);
if (present) showJob(present);
