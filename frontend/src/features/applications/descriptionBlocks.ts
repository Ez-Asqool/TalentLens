// How the public page shows a role description (S3-B11, D-50). The text stays plain text: the
// result holds strings only, rendered as React text nodes, never as HTML or markdown.
//
// - A blank line (empty or only spaces) starts a new paragraph block.
// - A line that starts with "- " or "• " is a bullet item; consecutive bullet lines form one list.
// - Every other line break is kept inside its text part.
// - Nothing else is detected: no headings, bold, links, or numbering. A line with leading spaces
//   before "- " is ordinary text, because the line does not start with the marker.

export type DescriptionPart = { kind: "text"; text: string } | { kind: "list"; items: string[] };

// One paragraph block: its text parts and lists in their order.
export type DescriptionBlock = DescriptionPart[];

const BLANK_LINES = /\n(?:[ \t]*\n)+/;
const BULLET_MARKERS = ["- ", "• "];

export function descriptionBlocks(description: string): DescriptionBlock[] {
  return description
    .replace(/\r\n?/g, "\n")
    .split(BLANK_LINES)
    .map((block) => block.replace(/^\n+|\n+$/g, ""))
    .filter((block) => block.trim() !== "")
    .map(blockParts);
}

function blockParts(block: string): DescriptionBlock {
  const parts: DescriptionBlock = [];
  for (const line of block.split("\n")) {
    const last = parts.at(-1);
    const marker = BULLET_MARKERS.find((bulletMarker) => line.startsWith(bulletMarker));
    if (marker) {
      const item = line.slice(marker.length);
      if (last?.kind === "list") last.items.push(item);
      else parts.push({ kind: "list", items: [item] });
    } else if (last?.kind === "text") {
      last.text += `\n${line}`;
    } else {
      parts.push({ kind: "text", text: line });
    }
  }
  return parts;
}
