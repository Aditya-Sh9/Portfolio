type MarkedProps = {
  text: string;
  /** Exact substrings of `text` to emphasise, for readers who scan rather than read. */
  marks?: readonly string[];
};

/**
 * Plain copy with a few phrases lifted for skimmers: a solid highlighter stroke with dark text
 * (`.mark` in globals.css; not an underline, which would read as a link). The words never change; the marks live beside the copy in the data, so
 * the copy stays clean where it is reused (page metadata). Keep it to one or two per paragraph,
 * or nothing stands out.
 */
export default function Marked({ text, marks = [] }: MarkedProps) {
  const found = marks.filter((mark) => text.includes(mark));
  if (found.length === 0) return text;

  const escaped = found.map((mark) => mark.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const parts = text.split(new RegExp(`(${escaped.join("|")})`));

  return parts.map((part, i) =>
    found.includes(part) ? (
      <strong
        key={i}
        className="mark box-decoration-clone px-1 font-medium text-ink"
      >
        {part}
      </strong>
    ) : (
      part
    ),
  );
}
