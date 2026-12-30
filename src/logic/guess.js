// 深さの予想（F-031）。予想は0.1刻み。実際の深さとの差が0.05以内なら的中（分数で比べる）
import { Fraction } from './fraction.js';
import { exact } from './physics.js';

export const GUESS_STEP = 0.1;
const GUESS_MARGIN = new Fraction(1n, 20n);
export function hitsGuess(depth, guess) {
  const d = depth.sub(exact(guess));
  return (d.sign() < 0 ? d.neg() : d).cmp(GUESS_MARGIN) <= 0;
}
