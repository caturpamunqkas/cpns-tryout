"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Render markdown soal dengan tabel (remark-gfm) + gambar dari /media/questions/.
 * `images` adalah array nama file; disisipkan sebagai blok gambar di bawah teks.
 */
export default function Markdown({ content, images }: { content: string; images?: string[] }) {
  return (
    <div className="prose-invert" style={{ lineHeight: 1.7 }}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
      {images && images.length > 0 && (
        <div className="flex flex-col gap-3 mt-4">
          {images.map((img) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={img}
              src={`/api/media/questions/${img}`}
              alt="gambar soal"
              className="max-w-full rounded"
              style={{ border: "1px solid var(--border)" }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
