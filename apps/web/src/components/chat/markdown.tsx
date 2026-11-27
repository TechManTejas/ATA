import { Fragment, type ReactNode } from "react";

/**
 * Minimal, safe markdown for assistant replies: headings, bold/italic, links,
 * bullet and numbered lists, paragraphs. No raw HTML is ever injected.
 */
export function Markdown({ text }: { text: string }) {
  const blocks = parseBlocks(text || "");
  return (
    <div className="ata-prose">
      {blocks.map((b, i) => {
        if (b.type === "heading") return <h3 key={i}>{inline(b.text)}</h3>;
        if (b.type === "ul")
          return (
            <ul key={i}>
              {b.items.map((it, j) => (
                <li key={j}>{inline(it)}</li>
              ))}
            </ul>
          );
        if (b.type === "ol")
          return (
            <ol key={i}>
              {b.items.map((it, j) => (
                <li key={j}>{inline(it)}</li>
              ))}
            </ol>
          );
        return <p key={i}>{inline(b.text)}</p>;
      })}
    </div>
  );
}

type Block =
  | { type: "heading"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] };

function parseBlocks(src: string): Block[] {
  const lines = src.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];

  const flush = () => {
    if (para.length) {
      blocks.push({ type: "p", text: para.join(" ") });
      para = [];
    }
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    // "1) Jurisdiction" / "**Resources:**" on their own line read as section headings
    const sectionNum = line.match(/^\d+\)\s+(.*)$/);
    const boldOnly = line.match(/^\*\*([^*]+?):?\*\*:?$/);
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const numbered = line.match(/^\d+[.]\s+(.*)$/);

    if (heading || sectionNum || boldOnly) {
      flush();
      blocks.push({
        type: "heading",
        text: (heading?.[1] || sectionNum?.[1] || boldOnly?.[1] || "").replace(/\*\*/g, "").replace(/:$/, ""),
      });
    } else if (bullet) {
      flush();
      const last = blocks[blocks.length - 1];
      if (last?.type === "ul") last.items.push(bullet[1]);
      else blocks.push({ type: "ul", items: [bullet[1]] });
    } else if (numbered) {
      flush();
      const last = blocks[blocks.length - 1];
      if (last?.type === "ol") last.items.push(numbered[1]);
      else blocks.push({ type: "ol", items: [numbered[1]] });
    } else {
      para.push(line);
    }
  }
  flush();
  return blocks;
}

const INLINE = /(\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*|(https?:\/\/[^\s)]+))/g;

function inline(text: string): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  INLINE.lastIndex = 0;
  while ((m = INLINE.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[2] && m[3]) {
      out.push(
        <a key={m.index} href={m[3]} target="_blank" rel="noreferrer">
          {m[2]}
        </a>,
      );
    } else if (m[4]) {
      out.push(<strong key={m.index}>{m[4]}</strong>);
    } else if (m[5]) {
      out.push(<em key={m.index}>{m[5]}</em>);
    } else if (m[6]) {
      out.push(
        <a key={m.index} href={m[6]} target="_blank" rel="noreferrer">
          {prettyUrl(m[6])}
        </a>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <Fragment>{out}</Fragment>;
}

export function prettyUrl(url: string) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
