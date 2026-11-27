import { Fragment, type ReactNode } from "react";
import { Linking, Text, View } from "react-native";
import type { Palette } from "@/lib/theme";

type Block =
  | { type: "heading"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] };

function parseBlocks(src: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    para = [];
  };
  for (const raw of src.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = line.match(/^#{1,6}\s+(.*)$/) || line.match(/^\d+\)\s+(.*)$/) || line.match(/^\*\*([^*]+?):?\*\*:?$/);
    const bullet = line.match(/^[-*•]\s+(.*)$/);
    const numbered = line.match(/^\d+[.]\s+(.*)$/);
    if (heading) {
      flush();
      blocks.push({ type: "heading", text: heading[1].replace(/\*\*/g, "").replace(/:$/, "") });
    } else if (bullet || numbered) {
      flush();
      const type = bullet ? "ul" : "ol";
      const item = (bullet || numbered)![1];
      const last = blocks[blocks.length - 1];
      if (last && last.type === type) last.items.push(item);
      else blocks.push({ type, items: [item] });
    } else {
      para.push(line);
    }
  }
  flush();
  return blocks;
}

const INLINE = /(\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*([^*]+)\*\*|(https?:\/\/[^\s)]+))/g;

function inline(text: string, c: Palette): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  INLINE.lastIndex = 0;
  while ((m = INLINE.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const url = m[3] || m[5];
    if (url) {
      const label = m[2] || url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
      out.push(
        <Text key={m.index} style={{ color: c.accent, textDecorationLine: "underline" }} onPress={() => void Linking.openURL(url)}>
          {label}
        </Text>,
      );
    } else if (m[4]) {
      out.push(
        <Text key={m.index} style={{ fontWeight: "700", color: c.foreground }}>
          {m[4]}
        </Text>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <Fragment>{out}</Fragment>;
}

export function Markdown({ text, c }: { text: string; c: Palette }) {
  const body = { color: c.foreground, fontSize: 15, lineHeight: 23 } as const;
  return (
    <View style={{ gap: 6 }}>
      {parseBlocks(text || "").map((b, i) => {
        if (b.type === "heading") {
          return (
            <Text key={i} style={{ marginTop: i ? 6 : 0, color: c.accent, fontSize: 11.5, fontWeight: "700", letterSpacing: 0.9, textTransform: "uppercase" }}>
              {b.text}
            </Text>
          );
        }
        if (b.type === "p") {
          return (
            <Text key={i} style={body}>
              {inline(b.text, c)}
            </Text>
          );
        }
        return (
          <View key={i} style={{ gap: 4 }}>
            {b.items.map((it, j) => (
              <View key={j} style={{ flexDirection: "row", gap: 8 }}>
                <Text style={[body, { color: c.muted, minWidth: 14 }]}>{b.type === "ol" ? `${j + 1}.` : "•"}</Text>
                <Text style={[body, { flex: 1 }]}>{inline(it, c)}</Text>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

export function stripMarkdown(text: string) {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\*\*?/g, "")
    .replace(/#{1,6}\s*/g, "")
    .replace(/`+/g, "")
    .replace(/\n+/g, ". ")
    .trim();
}
