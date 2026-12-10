"use client";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/**
 * Render markdown soal dengan tabel (remark-gfm) + gambar dari /media/questions/.
 * `images` adalah array nama file; disisipkan sebagai blok gambar di bawah teks.
 */
export default function Markdown({ content, images }: { content: string; images?: string[] }) {
  return (
    <div className="leading-7 text-[15px]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          table: (props) => (
            <div className="my-3 overflow-x-auto">
              <table className="w-full border-collapse text-sm" {...props} />
            </div>
          ),
          th: (props) => (
            <th className="border border-border bg-secondary px-2.5 py-1.5 text-left font-semibold" {...props} />
          ),
          td: (props) => <td className="border border-border px-2.5 py-1.5 align-top" {...props} />,
          p: (props) => <p className="mb-2.5 last:mb-0" {...props} />,
          ul: (props) => <ul className="mb-2.5 list-disc pl-5" {...props} />,
          ol: (props) => <ol className="mb-2.5 list-decimal pl-5" {...props} />,
        }}
      >
        {content}
      </ReactMarkdown>
      {images && images.length > 0 && (
        <div className="flex flex-col gap-3 mt-4">
          {images.map((img) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={img}
              src={`/api/media/questions/${img}`}
              alt="gambar soal"
              className="max-w-full rounded-lg border border-border"
            />
          ))}
        </div>
      )}
    </div>
  );
}
