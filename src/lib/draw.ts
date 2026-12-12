import type { PrismaTx } from "./db";
import type { ExamConfig, Subtes } from "./config";
import { SUBTES_ORDER } from "./config";

export class InsufficientBankError extends Error {
  constructor(subtes: Subtes, have: number, need: number) {
    super(`Bank soal ${subtes} kurang: ada ${have}, butuh ${need}`);
  }
}

export interface DrawnQuestion {
  questionId: number;
  subtes: Subtes;
  order: number;
}

/** Fisher-Yates shuffle dengan rng injectable. */
function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Tarik soal acak per subtes sesuai config, urutan blok TWK -> TIU -> TKP.
 * Melempar InsufficientBankError (tanpa insert apa pun) jika bank kurang.
 */
export async function drawAttemptQuestions(
  tx: PrismaTx,
  config: ExamConfig,
  rng: () => number = Math.random
): Promise<DrawnQuestion[]> {
  const result: DrawnQuestion[] = [];
  let order = 1;
  for (const subtes of SUBTES_ORDER) {
    const key = subtes.toLowerCase() as Lowercase<Subtes>;
    const count = config[key].count;
    const pool = await tx.question.findMany({
      where: { subtes, active: true },
      select: { id: true },
    });
    if (pool.length < count) {
      throw new InsufficientBankError(subtes, pool.length, count);
    }
    const picked = shuffle(pool, rng).slice(0, count);
    for (const p of picked) {
      result.push({ questionId: p.id, subtes, order: order++ });
    }
  }
  return result;
}
