export type QuizKeyAction =
  | { type: "CHOICE"; key: string }
  | { type: "PREV" }
  | { type: "NEXT" };

const CHOICE_KEYS = new Set(["A", "B", "C", "D", "E"]);

/**
 * Memetakan input tombol keyboard pada layar simulasi CAT menjadi aksi kuis.
 * Mengabaikan kombinasi modifier (Ctrl/Meta/Alt) atau fokus pada elemen input teks.
 */
export function resolveQuizShortcut(
  event: {
    key: string;
    ctrlKey?: boolean;
    metaKey?: boolean;
    altKey?: boolean;
    repeat?: boolean;
    defaultPrevented?: boolean;
    isEditableTarget?: boolean;
  },
  availableOptionKeys: string[]
): QuizKeyAction | null {
  if (
    event.defaultPrevented ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.repeat ||
    event.isEditableTarget
  ) {
    return null;
  }

  const upper = event.key.toUpperCase();
  if (CHOICE_KEYS.has(upper)) {
    const matched = availableOptionKeys.find((optKey) => optKey.toUpperCase() === upper);
    return matched ? { type: "CHOICE", key: matched } : null;
  }

  if (event.key === "ArrowLeft") return { type: "PREV" };
  if (event.key === "ArrowRight") return { type: "NEXT" };
  return null;
}
