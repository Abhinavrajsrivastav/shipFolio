import React from 'react';

// Renders the small subset of markdown the AI mentor uses: fenced code, headings,
// bullet / numbered lists, **bold** and `inline code`. Builds React elements only,
// never raw HTML, so model output can't inject markup.

function inline(text, keyPrefix) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((p, i) => {
    const key = `${keyPrefix}-${i}`;
    if (p.startsWith('`') && p.endsWith('`')) return <code key={key}>{p.slice(1, -1)}</code>;
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={key}>{p.slice(2, -2)}</strong>;
    return <React.Fragment key={key}>{p}</React.Fragment>;
  });
}

export default function MiniMarkdown({ text }) {
  const blocks = [];
  const chunks = text.split(/```/);
  chunks.forEach((chunk, ci) => {
    if (ci % 2 === 1) {
      const nl = chunk.indexOf('\n');
      const code = nl >= 0 ? chunk.slice(nl + 1) : chunk;
      blocks.push(<pre key={`c${ci}`}><code>{code.replace(/\n$/, '')}</code></pre>);
      return;
    }
    let list = null;
    const flush = () => {
      if (list) {
        const Tag = list.ordered ? 'ol' : 'ul';
        blocks.push(<Tag key={`l${ci}-${blocks.length}`}>{list.items}</Tag>);
        list = null;
      }
    };
    chunk.split('\n').forEach((line, li) => {
      const key = `${ci}-${li}`;
      const bullet = line.match(/^\s*[-*•]\s+(.*)/);
      const numbered = line.match(/^\s*\d+[.)]\s+(.*)/);
      const heading = line.match(/^\s*#{1,4}\s+(.*)/);
      if (bullet || numbered) {
        const ordered = !!numbered;
        if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] }; }
        list.items.push(<li key={key}>{inline((bullet || numbered)[1], key)}</li>);
        return;
      }
      flush();
      if (heading) blocks.push(<h4 key={key}>{inline(heading[1], key)}</h4>);
      else if (line.trim()) blocks.push(<p key={key}>{inline(line, key)}</p>);
    });
    flush();
  });
  return <div className="md">{blocks}</div>;
}
