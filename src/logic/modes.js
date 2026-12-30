// 連続プレイの決まり（要件7章）。AQUA NOTES の modes.js に合わせる。
// NGは沈没や関門への衝突。上限を超えるとゲームオーバー。記録は端末に保存し、消さない（C-04）。
export const MODES_KEY = 'float-modes-v1';

export const LEVELS = Object.freeze([
  Object.freeze({ id: 'free', name: 'フリー', limit: null, note: '上限なし' }),
  Object.freeze({ id: 'normal', name: 'ノーマル', limit: 10, note: 'NG 10回まで' }),
  Object.freeze({ id: 'expert', name: 'エキスパート', limit: 5, note: 'NG 5回まで' })
]);
export const levelOf = id => LEVELS.find(l => l.id === id) ?? null;

export class ContinuousRun {
  // chapter を渡すと、その章だけの連続プレイ（start は STAGES での最初の面の位置）
  constructor(levelId, stageCount, chapter = null) {
    const level = levelOf(levelId);
    if (!level) throw new Error(`レベル ${levelId} がありません。`);
    this.level = level;
    this.stageCount = stageCount;
    this.chapter = chapter;
    this.start = chapter?.start ?? 0;
    this.position = 0;
    this.cleared = 0;
    this.ng = 0;
    this.over = false;
    this.complete = false;
  }
  // 最高記録の鍵：章ごと×レベルごと。章の無い通しの記録（以前の版）は、レベルの id のまま残す
  get bestKey() { return this.chapter ? `${this.chapter.id}/${this.level.id}` : this.level.id; }
  get left() { return this.level.limit === null ? null : Math.max(0, this.level.limit - this.ng); }
  // 制限のあるレベルでは、出航まで深さを見せない
  get hidesDepth() { return this.level.limit !== null; }
  // 途中からの再開（F-029）。閉じたときの面・NGの数から始める
  resume(saved) {
    if (!saved || !(saved.position >= 0 && saved.position < this.stageCount)) return this;
    this.position = this.cleared = saved.position;
    this.ng = Math.max(0, saved.ng | 0);
    return this;
  }
  // outcome は 'ng' か 'clear'。次にすることを返す：retry、gameover、next、complete
  record(outcome) {
    if (this.over || this.complete) throw new Error('この連続プレイは終わっています。');
    if (outcome === 'ng') {
      this.ng++;
      if (this.level.limit !== null && this.ng > this.level.limit) { this.over = true; return 'gameover'; }
      return 'retry';
    }
    this.cleared++;
    if (this.position + 1 >= this.stageCount) { this.complete = true; return 'complete'; }
    this.position++;
    return 'next';
  }
}

const plain = v => (v && typeof v === 'object' && !Array.isArray(v) ? { ...v } : {});

// 記録：章×レベルごとの最高（クリアした面数）と、見た紙芝居。鍵は ContinuousRun.bestKey。保存できない端末でも遊べるよう、失敗は無視する
export class ModeBook {
  constructor(storage) {
    this.storage = storage;
    // marks：面ごとの印（c クリア、f 一発、g 予想）、songs：面ごとに集めた歌、saves：連続プレイの途中、daily：今日の航路、guess：予想の入り切り
    this.data = { best: {}, seen: {}, marks: {}, songs: {}, saves: {}, daily: {}, guess: false };
    try {
      const saved = JSON.parse(storage?.getItem(MODES_KEY) || 'null');
      if (saved && typeof saved === 'object') this.data = { best: plain(saved.best), seen: plain(saved.seen), marks: plain(saved.marks), songs: plain(saved.songs), saves: plain(saved.saves), daily: plain(saved.daily), guess: !!saved.guess };
    } catch { /* 読めないときは記録なしの扱い */ }
  }
  #save() { try { this.storage?.setItem(MODES_KEY, JSON.stringify(this.data)); return true; } catch { return false; } }
  best(levelId) { return this.data.best[levelId] ?? 0; }
  // 低い記録で、以前の最高を消さない
  recordBest(levelId, cleared) {
    if (cleared <= this.best(levelId)) return false;
    this.data.best[levelId] = cleared;
    this.#save();
    return true;
  }
  seen(id) { return !!this.data.seen[id]; }
  markSeen(id) { this.data.seen[id] = 1; this.#save(); }
  // 面の印。一度付いた印は消さない。新しく付いた印の名前を返す
  marks(stageId) { return this.data.marks[stageId] ?? {}; }
  addMarks(stageId, marks) {
    const now = this.marks(stageId), added = Object.keys(marks).filter(k => marks[k] && !now[k]);
    if (added.length) { this.data.marks[stageId] = { ...now, ...Object.fromEntries(added.map(k => [k, 1])) }; this.#save(); }
    return added;
  }
  // 歌：お題の並び（深さ×2）を文字にして持つ。お題の番号は作り直すと変わるため使わない
  songs(stageId) { return this.data.songs[stageId] ?? []; }
  addSong(stageId, target) {
    const key = target.join(','), list = this.songs(stageId);
    if (list.includes(key)) return false;
    this.data.songs[stageId] = [...list, key]; this.#save();
    return true;
  }
  // 連続プレイの途中。鍵は ContinuousRun.bestKey
  saved(key) { return this.data.saves[key] ?? null; }
  saveRun(key, state) { this.data.saves[key] = state; this.#save(); }
  dropRun(key) { delete this.data.saves[key]; this.#save(); }
  // 今日の航路：最初の1回の結果（first）は書き換えない
  dailyOf(day) { return this.data.daily[day] ?? null; }
  recordDaily(day, outcome) {
    const now = this.dailyOf(day);
    this.data.daily[day] = { first: now?.first ?? outcome, done: !!now?.done || outcome === 'clear' };
    this.#save();
  }
  dailyTotals() { const all = Object.values(this.data.daily); return { days: all.length, first: all.filter(d => d.first === 'clear').length }; }
  get guess() { return this.data.guess; }
  setGuess(on) { this.data.guess = !!on; this.#save(); }
}
