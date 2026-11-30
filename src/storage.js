// 端末のブラウザにデータを保存する（サーバーには送らない）
import { SAMPLES } from './samples.js';

const KEY = 'shohizei-riron-v1';

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (Array.isArray(data.items)) {
        return { version: 1, items: data.items, states: data.states ?? {}, guide: data.guide ?? null, quizScores: data.quizScores ?? {}, stats: data.stats ?? { quizCorrect: 0 }, plan: data.plan ?? null, schedule: data.schedule ?? null, mistakes: data.mistakes ?? [], answers: data.answers ?? [] };
      }
    }
  } catch {
    // 保存領域が使えない場合はサンプルで始める
  }
  return { version: 1, items: SAMPLES.map((s) => ({ ...s })), states: {}, guide: null, quizScores: {}, stats: { quizCorrect: 0 } };
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
