// 歌の航海日誌（F-032）。解いたメロディを、面ごとに集めて伴奏つきで聴き返す。
import { STAGES } from '../content/stages.js';
import { CHALLENGES } from '../content/challenges.js';
import { midiOf } from '../logic/pitch.js';
import { CHORDS, accompaniment } from '../logic/harmony.js';

const JN_NAME = { 0: 'ド', 2: 'レ', 4: 'ミ', 7: 'ソ', 9: 'ラ' };
const JN_HOME = 84;   // 帰着のド（面をクリアしたときと同じ）
const songName = h => JN_NAME[Math.round(midiOf(h / 2)) % 12];
const songStages = STAGES.filter(s => s.kind === 'melody');
const songPool = s => (CHALLENGES[s.id] ?? [s.route]).map(q => q.target.join(','));

export function journalScreen(ctx) {
  const { audio: au, book } = ctx;
  const rows = songStages.map(s => {
    // お題を作り直しても、集めた歌は消さない。今のお題に無い歌は後ろに並べる
    const pool = songPool(s), mine = book.songs(s.id), list = [...pool, ...mine.filter(k => !pool.includes(k))];
    return { s, list, mine, got: pool.filter(k => mine.includes(k)).length, all: pool.length };
  });
  const got = rows.reduce((a, r) => a + r.got, 0), all = rows.reduce((a, r) => a + r.all, 0);
  const c = ctx.show(`${ctx.topbar('歌の航海日誌')}
    <div class="song-view" role="status" aria-live="polite"><p>${got ? '番号を押すと、伴奏つきで聴けます。' : '「航路のメロディ」の面を解くと、歌がここに残ります。'}</p><b>${got}/${all}曲</b></div>
    <div class="song-list">${rows.map((r, i) => `<section><h2>${r.s.name.replace('　', ' ')}<small>${r.got}/${r.all}</small></h2><div class="song-row">${r.list.map((k, j) =>
      `<button class="song" data-r="${i}" data-k="${k}" ${r.mine.includes(k) ? '' : 'disabled'} aria-label="${r.s.name} ${j + 1}曲目${r.mine.includes(k) ? '' : '（まだ）'}">${r.mine.includes(k) ? j + 1 : '？'}</button>`).join('')}</div></section>`).join('')}</div>`, 'menu-layout song-menu');
  ctx.wire(c);
  const view = c.querySelector('.song-view');
  let turn = 0;
  // 音の高さを、航海図と同じく「上ほど高い音」の点と線で描く
  const picture = (hs, now) => {
    const w = 320 / (hs.length + 1), y = h => 8 + (h - 2) * 6, pts = hs.map((h, i) => [w * (i + 1), y(h)]);
    return `<svg viewBox="0 0 320 64" aria-hidden="true"><path d="M${pts.map(p => p.join(' ')).join('L')}" fill="none" stroke="#3f97c0" stroke-width="2" stroke-dasharray="4 3"/>${pts.map((p, i) => `<circle cx="${p[0]}" cy="${p[1]}" r="${i === now ? 7 : 4.5}" fill="${i === now ? '#d6452c' : '#23304a'}"/>`).join('')}</svg>`;
  };
  c.querySelectorAll('.song:not(:disabled)').forEach(b => b.onclick = async () => {
    au.unlock();
    const id = ++turn, hs = b.dataset.k.split(',').map(Number), names = hs.map(songName).join(' ');
    c.querySelectorAll('.song.on').forEach(x => x.classList.remove('on')); b.classList.add('on');
    const draw = now => { view.innerHTML = `<p>${rows[+b.dataset.r].s.name}<br>${names} → ド${ctx.muted() ? '（音なし）' : ''}</p>${picture(hs, now)}`; };
    const midis = hs.map(h => midiOf(h / 2)), acc = accompaniment(midis), live = () => id === turn && c.isConnected && !c.classList.contains('leave');
    for (let i = 0; i < hs.length; i++) {
      if (!live()) return;
      draw(i); au.depthBell(hs[i] / 2, 0.2, 0.7); au.chord(CHORDS[acc[i]]);
      await ctx.wait(520);
    }
    if (!live()) return;
    draw(-1); au.bell(JN_HOME, 0.22, 1.6); au.chord(CHORDS.I, 0.05, 1.6);
  });
}
