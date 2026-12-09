/** Renders seeded multi-line text (one step per line) as a readable list. */
export default function TreatmentText({ text }: { text: string }) {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length <= 1) return <p className="leading-relaxed">{text}</p>;
  return (
    <ul className="space-y-2 leading-relaxed">
      {lines.map((line, i) => (
        <li key={i} className={line.startsWith("*") ? "text-sm text-zinc-600" : ""}>
          {line}
        </li>
      ))}
    </ul>
  );
}
