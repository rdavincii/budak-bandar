import type { SaveData } from '../core/save';
import { fmtTime } from '../core/util';
import { CLUB_LIST, member, type Club } from '../play/clubs';
import { bagSize, has, level, need, SKILLS, titleOf, unlockLv, UNLOCKS, type Skill } from '../play/growth';
import { CATALOG, find, good, TOOLS, type Food } from '../play/items';
import { icon } from './icons';
import { esc, medal, rm } from './menu';
import type { Pictures } from './pictures';

const bar = (k: number, c = '') => `<span class="track ${c}"><i style="width:${Math.round(Math.max(0, Math.min(1, k)) * 100)}%"></i></span>`;
const pic = (src: string | null, ic: string) => (src ? `<img class="pic" src="${src}" alt=""/>` : `<i class="pic">${icon(ic)}</i>`);
export type Page = 'diri' | 'beg' | 'kelab' | 'kerja';

/** The six part-time jobs: where to find each and what it is. */
export const JOBS: { id: string; spot: string; name: string; icon: string; about: string }[] = [
  { id: 'promoter', spot: 'work-promoter', name: 'Promoter', icon: 'chat', about: 'Hand out flyers in Bukit Bintang to people who want one.' },
  { id: 'barista', spot: 'work-barista', name: 'Barista', icon: 'mug', about: 'Pour every cup to the line at the coffee cart.' },
  { id: 'rider', spot: 'work-rider', name: 'Food rider', icon: 'scoot', about: 'Three orders through the evening jam, to the guard or the door.' },
  { id: 'mamak', spot: 'work-mamak', name: 'Mamak waiter', icon: 'plate', about: 'Remember who ordered what.' },
  { id: 'burger', spot: 'work-burger', name: 'Burger stall cook', icon: 'burger', about: 'Flip, stack and wrap in the right order.' },
  { id: 'guide', spot: 'work-guide', name: 'Tour guide', icon: 'flag', about: 'Lead three tourists and answer their questions.' },
];

export const phoneBody = (s: SaveData, cab: string) => {
  const n = Object.values(s.bag).reduce((a, b) => a + b, 0), jobs = JOBS.filter((j) => has(s, j.id)).length, clubs = CLUB_LIST.filter((c) => member(s, c.id)).length;
  const t = (d: string, i: string, b: string, sm = '') => `<button data-do="${d}">${icon(i)}<b>${b}</b>${sm ? `<small>${sm}</small>` : ''}</button>`;
  return `<div class="tiles apps">${t('ride', 'car', 'NaikLah', cab)}${t('map', 'map', 'Map', 'Zoom and guide')}${t('diri', 'user', 'Profile', `Level ${level(s.xp).lv}`)}${t('beg', 'bag', 'Bag', `${n} of ${bagSize(s)}`)}
    ${s.wear.bike !== 'sewa' ? t('bike', 'bike', 'My bike', find('bike', s.wear.bike).name) : t('acts', 'trophy', 'Activities')}${t('kerja', 'work', 'Part-time', `${jobs} of ${JOBS.length} open`)}${t('kelab', 'run', 'Clubs', `${clubs} of 3 joined`)}${t('album', 'album', 'Album')}</div>`;
};

const skill = (s: SaveData, k: Skill) => `<li><i>${icon(SKILLS[k].icon)}</i><div><b>${SKILLS[k].name} <em>${Math.floor(s.fit[k])}</em></b>${bar(s.fit[k] / 100)}<span>${SKILLS[k].what}. ${(s.far[k] / 1000).toFixed(1)} km so far</span></div></li>`;
const self = (s: SaveData, P: Pictures) => {
  const L = level(s.xp), next = UNLOCKS.filter((u) => u.lv > L.lv).slice(0, 3);
  return `<div class="self"><img src="${P.me(s.wear)}" alt="You, right now"/><div>
    <div class="lvl"><b>${L.lv}</b><div><strong>${titleOf(L.lv)}</strong>${bar(L.into / L.of, 'xp')}<small>${L.into} of ${L.of} XP to level ${L.lv + 1}</small></div></div>
    <div class="vital"><span>${icon('wallet')}${rm(s.rm)}</span><span>${icon('bolt')}Energy ${Math.round(s.energy)}%</span><span class="${s.health < 25 ? 'bad' : ''}">${icon('heart')}Health ${Math.round(s.health)}%</span></div>
    ${CLUB_LIST.some((c) => member(s, c.id)?.award) ? `<p class="titles">${CLUB_LIST.filter((c) => member(s, c.id)?.award).map((c) => `<span>${icon('trophy')}${c.award}</span>`).join('')}</p>` : ''}
    <ul class="goals fits">${skill(s, 'run')}${skill(s, 'ride')}${skill(s, 'skate')}</ul>
    ${next.length ? `<p class="soon">Coming up: ${next.map((u) => `<span>${icon(u.icon)}Lv ${u.lv} ${u.name}</span>`).join('')}</p>` : ''}</div></div>`;
};
const bag = (s: SaveData, P: Pictures) => {
  const list = Object.entries(s.bag).filter(([, n]) => n > 0), n = list.reduce((a, [, q]) => a + q, 0), bike = find('bike', s.wear.bike);
  return `<p>${n} of ${bagSize(s)} places used. Food can be packed at any stall, tools come from a Kedai Serbaneka.</p><ul class="menu bagged">
    ${bike.id !== 'sewa' ? `<li>${pic(P.item('bike', bike.id), 'bike')}<div><b>${bike.name}</b><span>Your own bicycle, never far away.</span></div><button class="btn" data-do="bike">Ride</button></li>` : ''}
    ${list.map(([id, q]) => {
      const g = good(id)!;
      return `<li>${pic(P.dish(id), g.icon)}<div><b>${g.name} <em>x${q}</em></b><span>${g.keep ? g.desc : effects(g)}</span></div>${g.keep ? '' : `<button class="btn" data-do="use" data-id="${id}">Use</button>`}</li>`;
    }).join('') || (bike.id !== 'sewa' ? '' : '<li><div><b>Nothing yet</b><span>Tap Bungkus at a food stall to pack something for later.</span></div></li>')}</ul>`;
};
export const effects = (f: { energy: number; hp?: number; boost: number; stam?: boolean }) => [f.stam ? 'Full stamina' : '', f.energy ? `Energy +${f.energy}` : '', f.hp ? `Health +${f.hp}` : '', f.boost ? `Speed ${f.boost} s` : ''].filter(Boolean).join(', ');
const clubs = (s: SaveData, faces: Record<string, string>) => `<ul class="goals">${CLUB_LIST.map((c) => {
  const m = member(s, c.id);
  return `<li class="${m?.award ? 'ok' : ''}"><img class="face" src="${faces[c.captain.face]}" alt=""/><div><b>${c.name}</b><span>${m?.award ? c.award : m ? `${m.pts} of ${c.goal} points to ${c.award}` : `Join at ${SKILLS[c.skill].name} ${c.entry}. You are at ${Math.floor(s.fit[c.skill])}.`}</span>${bar(m ? (m.award ? 1 : m.pts / c.goal) : s.fit[c.skill] / c.entry)}</div>
  <span class="won">${c.sessions.map((q) => medal(m?.won[q.id] ?? 0)).join('')}</span><button class="btn mini" data-do="go" data-id="${c.spot}">Guide me</button></li>`;
}).join('')}</ul>`;
const work = (s: SaveData) => `<p>A shift takes about a minute and a half. Better shifts pay better tips${has(s, 'tips') ? ', and yours are doubled' : ''}.</p><ul class="goals jobs">${JOBS.map((j) => {
  const ok = has(s, j.id), w = s.work[j.id];
  return `<li class="${ok ? '' : 'shut'}"><i>${icon(ok ? j.icon : 'lock')}</i><div><b>${j.name}</b><span>${ok ? j.about : `Opens at level ${unlockLv(j.id)}`}</span>${w ? `<span>${w.n} shift${w.n > 1 ? 's' : ''}, best pay ${rm(w.best)}</span>` : ''}</div>${medal(s.medals['kerja-' + j.id] ?? 0)}${ok ? `<button class="btn mini" data-do="go" data-id="${j.spot}">Guide me</button>` : ''}</li>`;
}).join('')}</ul>`;
export const profileBody = (s: SaveData, page: Page, P: Pictures, faces: Record<string, string>) => `<nav class="tabs">${([['diri', 'Me'], ['beg', 'Bag'], ['kelab', 'Clubs'], ['kerja', 'Part-time']] as [Page, string][]).map(([k, n]) => `<button data-do="page" data-id="${k}" aria-pressed="${k === page}">${n}</button>`).join('')}</nav>
  ${page === 'diri' ? self(s, P) : page === 'beg' ? bag(s, P) : page === 'kelab' ? clubs(s, faces) : work(s)}`;

/** The captain's table: sign up, sessions, and the gear only award winners may buy. */
export const clubBody = (s: SaveData, c: Club, P: Pictures, faces: Record<string, string>) => {
  const m = member(s, c.id), fit = Math.floor(s.fit[c.skill]), ok = fit >= c.entry, S = SKILLS[c.skill].name;
  const gear = CATALOG[c.slot].filter((i) => 'club' in i && i.club === c.id);
  const unit = (q: (typeof c.sessions)[number], n: number) => (q.kind === 'race' ? fmtTime(n) : q.kind === 'game' ? `${n} tricks` : n.toLocaleString());
  return `<div class="quote"><img src="${faces[c.captain.face]}" alt=""/><div><b>${c.captain.name}</b><p>${m?.award ? c.awardLine : m ? `${m.pts} points already. ${c.goal} and a medal in every session makes you ${c.award}.` : c.intro}</p></div></div>
  ${m ? '' : `<div class="join">${ok ? `<button class="btn go" data-do="join">Join, ${rm(c.fee)}</button>` : `<p>${icon('lock')}Reach <b>${S} ${c.entry}</b> first. You are at ${fit}. ${c.skill === 'run' ? 'Run anywhere in the city to train.' : c.skill === 'ride' ? 'Rent a bike and ride anywhere to train.' : 'Skate anywhere to train.'}</p>`}</div>`}
  ${m ? `<div class="tiles three">${c.sessions.map((q) => `<button data-do="go" data-id="${q.id}" ${fit < q.min ? 'disabled' : ''}>${medal(m.won[q.id] ?? 0)}<b>${q.name}</b><small>${fit < q.min ? `Needs ${S} ${q.min}` : q.about}</small><small>Gold: ${unit(q, q.marks[2])}</small></button>`).join('')}</div>${bar(m.award ? 1 : m.pts / c.goal, 'club')}` : ''}
  <h3>${c.award} gear</h3><div class="racks">${gear.map((it) => {
    const own = s.owned.includes(`${c.slot}:${it.id}`), on = s.wear[c.slot] === it.id, img = P.item(c.slot, it.id);
    return `<button class="item ${on ? 'on' : ''} ${m?.award ? '' : 'lock'}" data-do="gear" data-id="${it.id}" ${m?.award && (own || s.rm >= it.price) ? '' : 'disabled'}><img class="shot" src="${img}" alt=""/><b>${it.name}</b><span>${'about' in it ? it.about : ''}</span><small>${on ? 'In use' : own ? 'Use this' : m?.award ? rm(it.price) : `${icon('lock')}Award winners only`}</small></button>`;
  }).join('')}</div>`;
};

export const foodBody = (menu: Food[], s: SaveData, P: Pictures) => {
  const full = Object.values(s.bag).reduce((a, b) => a + b, 0) >= bagSize(s);
  return `<ul class="menu">${menu.map((f, i) => `<li>${pic(P.dish(f.id), 'plate')}<div><b>${f.name}</b><span>${f.desc}</span><em>${icon('bolt')}${effects({ ...f, boost: 0 })}</em></div>
  <div class="two"><button class="btn" data-do="eat" data-i="${i}" ${s.rm < f.price ? 'disabled' : ''}>${rm(f.price)}</button><button class="btn mini ghost" data-do="pack" data-i="${i}" ${s.rm < f.price || full ? 'disabled' : ''}>Bungkus</button></div></li>`).join('')}</ul>`;
};
export const martBody = (s: SaveData, P: Pictures) => {
  const n = Object.values(s.bag).reduce((a, b) => a + b, 0), full = n >= bagSize(s);
  return `<p>Everything goes in your bag. ${n} of ${bagSize(s)} places used.</p><ul class="menu">${TOOLS.map((g) => `<li>${pic(P.dish(g.id), g.icon)}<div><b>${g.name}${s.bag[g.id] ? ` <em>have ${s.bag[g.id]}</em>` : ''}</b><span>${g.desc}</span></div><button class="btn" data-do="buy" data-id="${g.id}" ${s.rm < g.price || full || (g.keep && s.bag[g.id]) ? 'disabled' : ''}>${rm(g.price)}</button></li>`).join('')}</ul>`;
};
export const rideBody = (name: string, far: number, app: number, taxi: number, s: SaveData) => `<p>To <b>${esc(name)}</b>, ${far >= 1000 ? `${(far / 1000).toFixed(1)} km` : `${Math.round(far)} m`} by road.</p>
  <div class="tiles two">
    <button data-do="app" ${s.rm < app ? 'disabled' : ''}>${icon('car')}<b>NaikLah</b><small>Comes to you, quick and quiet</small><strong>${rm(app)}</strong></button>
    <button data-do="taxi" ${s.rm < taxi ? 'disabled' : ''}>${icon('chat')}<b>Teksi Bandar</b><small>Cheaper, and Uncle tells you things</small><strong>${rm(taxi)}</strong></button>
  </div>${has(s, 'cab') ? '<p class="soon">Regular customer price: half off every ride.</p>' : ''}`;
export { need };
