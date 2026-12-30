// 今日の航路（F-030）。抽選せず、日本時間の日付からお題を決める。だれが開いても同じお題になる。
// 初めての人も遊べるよう、水の面（水1〜5）だけから出す。5面×8問で、40日で一巡する。
export const DAILY_STAGES = Object.freeze(['w1', 'w2', 'w3', 'w4', 'w5']);
const DAY = 86400000;
const pad2 = x => String(x).padStart(2, '0');

// 日本時間の日付（YYYY-MM-DD）。now はミリ秒。back 日前も求められる
export function dayKey(now, back = 0) {
  const t = new Date(now + 9 * 3600000 - back * DAY);
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`;
}
// 日付のお題：{ id: 面の id, q: 何番目のお題か }
export function dailyPick(key, sizeOf) {
  const day = Math.round(Date.parse(`${key}T00:00:00Z`) / DAY), n = DAILY_STAGES.length;
  const id = DAILY_STAGES[((day % n) + n) % n], size = sizeOf(id);
  return { id, q: size ? ((Math.floor(day / n) % size) + size) % size : 0 };
}
