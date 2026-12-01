const lists = document.querySelector('.sample-lists');
const filters = document.querySelectorAll('.filters');
const search = document.querySelector('input[type=search]');
const results = document.querySelector('.results');
const dialog = document.querySelector('.preview');
const closeButton = dialog.querySelector('.close');
const stage = dialog.querySelector('.stage');
const viewport = stage.querySelector('.viewport');
const frame = viewport.querySelector('iframe');
const openTab = dialog.querySelector('.open-tab');
const title = dialog.querySelector('h2');
const widths = [...dialog.querySelectorAll('[data-width]')];
let samples = [];
let visible = [];
const selected = {group: '', genre: '', motion: ''};
const allLabels = {group: 'All business types', genre: 'All genres', motion: 'All motion effects'};
const facets = {
  group: ['Animals & pets', 'Automotive', 'Beauty & personal care', 'Creative & portfolios',
    'Culture & science', 'Fashion & retail', 'Fitness & wellness', 'Food & beverage',
    'Gaming & entertainment', 'Home & outdoor services', 'Real estate', 'Software',
    'Travel & places', 'Web3 & digital collectibles'],
  genre: ['Brutalist / grunge', 'Cinematic / immersive', 'Collage / zine', 'Cyberpunk / techwear',
    'Editorial / minimal', 'Luxury / gothic serif', 'Organic / sculptural', 'Pop / color-blocked', 'Y2K / chrome'],
};
let current = null;
let returnFocus = null;
let width = matchMedia('(max-width:660px)').matches ? 390 : 1440;

const pathFor = sample => sample.path || '/work/' + sample.id + '/';
const hashFor = sample => '#sample-' + sample.id;

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function card(sample, index, grouped) {
  const li = element('li');
  const link = element('a', 'sample');
  link.href = pathFor(sample);
  link.dataset.sample = sample.id;
  const thumb = element('div', 'thumb');
  const img = element('img');
  img.alt = '';
  img.width = 1440;
  img.height = 900;
  img.loading = index < 1 ? 'eager' : 'lazy';
  img.decoding = 'async';
  img.src = '/assets/work-' + sample.id + '.webp';
  thumb.append(img);
  const meta = element('div', 'card-meta');
  const tags = element('p', 'tags');
  tags.append(...[sample.genre, ...sample.tags, ...(sample.motion || [])].map(tag => element('span', '', tag)));
  const arrow = element('span', 'arrow', '↗');
  arrow.setAttribute('aria-hidden', 'true');
  meta.append(element('p', 'niche', sample.niche), element(grouped ? 'h3' : 'h2', '', sample.name), tags, arrow);
  link.append(thumb, meta);
  li.append(link);
  return li;
}

function render() {
  const terms = search.value.trim().toLowerCase().split(/\s+/);
  const matches = samples.filter(sample =>
    Object.entries(selected).every(([key, value]) => !value ||
      (key === 'motion' ? sample.motion?.includes(value) : sample[key] === value)) &&
    terms.every(term => [sample.name, sample.niche, sample.group, sample.genre, ...sample.tags, ...(sample.motion || [])].join(' ').toLowerCase().includes(term)));
  const grouped = !selected.genre;
  const sections = grouped
    ? facets.genre.map(genre => [genre, matches.filter(sample => sample.genre === genre)]).filter(([, items]) => items.length)
    : [['', matches]];
  visible = sections.flatMap(([, items]) => items);
  let index = 0;
  lists.replaceChildren(...sections.map(([genre, items]) => {
    const grid = element('ul', 'grid');
    grid.setAttribute('role', 'list');
    grid.append(...items.map(sample => card(sample, index++, grouped)));
    if (!grouped) return grid;
    const section = element('section', 'genre-section');
    const heading = element('h2', 'genre-title', genre);
    heading.id = 'genre-' + facets.genre.indexOf(genre);
    section.setAttribute('aria-labelledby', heading.id);
    section.append(heading, grid);
    return section;
  }));
  results.textContent = visible.length
    ? visible.length + (visible.length === 1 ? ' design' : ' designs')
    : 'No designs match. Try another search or category.';
}

function fit() {
  if (!dialog.open) return;
  const style = getComputedStyle(stage);
  const available = stage.clientWidth - 2 * parseFloat(style.paddingLeft);
  const height = stage.clientHeight - 2 * parseFloat(style.paddingTop);
  const scale = Math.min(1, available / width);
  viewport.style.width = width * scale + 'px';
  viewport.style.height = height + 'px';
  frame.style.width = width + 'px';
  frame.style.height = Math.ceil(height / scale) + 'px';
  frame.style.transform = 'scale(' + scale + ')';
  widths.forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.width) === width));
}

function show(sample) {
  if (current === sample) return;
  current = sample;
  title.textContent = sample.name;
  frame.title = sample.name + ' website preview';
  openTab.href = pathFor(sample);
  const sequence = visible.includes(sample) ? visible : samples;
  dialog.querySelectorAll('.prev,.next').forEach(button => button.disabled = sequence.length < 2);
  if (!dialog.open) {
    returnFocus ||= document.activeElement;
    dialog.showModal();
    fit();
  }
  frame.contentWindow.location.replace(openTab.href);
}

function hide() {
  if (!dialog.open) return;
  dialog.close();
  frame.contentWindow.location.replace('about:blank');
  current = null;
  if (returnFocus instanceof HTMLElement && returnFocus !== document.body && returnFocus.isConnected) {
    returnFocus.focus();
  } else {
    document.querySelector('#main').focus();
  }
  returnFocus = null;
}

function syncHash() {
  const sample = samples.find(item => hashFor(item) === location.hash);
  if (sample) show(sample);
  else hide();
}

function dismiss() {
  if (history.state?.libraryPreview) history.back();
  else {
    history.replaceState(null, '', location.pathname + location.search);
    hide();
  }
}

function step(direction) {
  const sequence = visible.includes(current) ? visible : samples;
  const next = sequence[(sequence.indexOf(current) + direction + sequence.length) % sequence.length];
  history.replaceState(history.state, '', hashFor(next));
  show(next);
}

lists.addEventListener('click', event => {
  const link = event.target.closest('[data-sample]');
  if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const sample = samples.find(item => item.id === link.dataset.sample);
  returnFocus = link;
  history.pushState({libraryPreview: true}, '', hashFor(sample));
  show(sample);
});
filters.forEach(filter => filter.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  selected[filter.dataset.facet] = button.dataset.value;
  filter.querySelectorAll('button').forEach(item => item.setAttribute('aria-pressed', item === button));
  render();
}));
search.addEventListener('input', render);
widths.forEach(button => button.addEventListener('click', () => {
  width = Number(button.dataset.width);
  fit();
}));
new ResizeObserver(fit).observe(stage);
closeButton.addEventListener('click', dismiss);
dialog.addEventListener('cancel', event => {
  event.preventDefault();
  dismiss();
});
dialog.querySelector('.prev').addEventListener('click', () => step(-1));
dialog.querySelector('.next').addEventListener('click', () => step(1));
dialog.querySelector('[data-wrap]').addEventListener('focus', () => closeButton.focus());
closeButton.addEventListener('keydown', event => {
  if (event.key !== 'Tab' || !event.shiftKey) return;
  event.preventDefault();
  openTab.focus();
});
frame.addEventListener('load', () => {
  frame.contentDocument?.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    dismiss();
  }, {capture: true});
});
addEventListener('hashchange', syncHash);

try {
  const response = await fetch('/library/samples.json');
  if (!response.ok) throw new Error('Could not load the library');
  samples = await response.json();
  facets.motion = [...new Set(samples.flatMap(sample => sample.motion || []))].sort();
  for (const filter of filters) {
    const facet = filter.dataset.facet;
    for (const value of ['', ...facets[facet]]) {
      const button = element('button', '', value || allLabels[facet]);
      button.type = 'button';
      button.dataset.value = value;
      button.setAttribute('aria-pressed', !value);
      filter.append(button);
    }
  }
  search.disabled = false;
  render();
  syncHash();
  window.Kit?.ready((gsap, kit) => {
    if (gsap && !kit.reduce) gsap.from('.dot', {scale: 0, duration: .55, ease: 'back.out(2)'});
  });
} catch {
  results.textContent = 'The library could not load. Refresh to try again.';
} finally {
  document.querySelector('.collection').removeAttribute('aria-busy');
}
