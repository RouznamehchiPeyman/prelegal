import { Fragment } from "react";
import type { LegalDocument } from "@/lib/document";
import type { Block, Run } from "@/lib/markdown";
import { Disclaimer } from "./Disclaimer";

function Runs({ runs }: { runs: Run[] }) {
  return runs.map((run, i) => {
    if (run.href) {
      return (
        <a key={i} href={run.href} target="_blank" rel="noreferrer">
          {run.text}
        </a>
      );
    }
    if (run.kind === "bold" || run.term) {
      const Tag = run.kind === "bold" ? "strong" : "span";
      return (
        <Tag key={i} className={run.term ? "run-term" : undefined}>
          {run.text}
        </Tag>
      );
    }
    if (run.kind) {
      return (
        <span key={i} className={`run-${run.kind}`}>
          {run.text}
        </span>
      );
    }
    return <Fragment key={i}>{run.text}</Fragment>;
  });
}

function PreviewBlock({ block }: { block: Block }) {
  switch (block.type) {
    case "heading": {
      // The page's own h1 is outside the document, so start one level down.
      const Heading = `h${Math.min(block.level + 1, 6)}` as "h2" | "h3" | "h4";
      return (
        <Heading>
          <Runs runs={block.runs} />
        </Heading>
      );
    }
    case "paragraph":
      return (
        <p>
          <Runs runs={block.runs} />
        </p>
      );
    case "hint":
      return (
        <p className="hint">
          <Runs runs={block.runs} />
        </p>
      );
    case "checkbox":
      return (
        <p className="option">
          <span
            className="box"
            role="img"
            aria-label={block.checked ? "Selected" : "Not selected"}
            data-checked={block.checked}
          />
          <span>
            <Runs runs={block.runs} />
          </span>
        </p>
      );
    case "clause":
      return (
        <p className="clause" data-depth={block.depth}>
          <span>{block.number}</span>
          <span>
            <Runs runs={block.runs} />
          </span>
        </p>
      );
    case "table": {
      const [header, ...rows] = block.rows;
      return (
        <div className={block.answers ? "answers" : undefined}>
          <table>
            <thead>
              <tr>
                {header.map((cell, i) =>
                  cell.length ? (
                    <th key={i} scope="col">
                      <Runs runs={cell} />
                    </th>
                  ) : (
                    <td key={i} />
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map(([label, ...cells], r) => (
                <tr key={r}>
                  <th scope="row">
                    <Runs runs={label} />
                  </th>
                  {cells.map((cell, c) => (
                    <td key={c}>
                      <Runs runs={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
  }
}

export function DocumentPreview({ document }: { document?: LegalDocument }) {
  return (
    <section className="preview" aria-label="Document preview">
      <Disclaimer />
      {!document && (
        <p className="placeholder">Your document will appear here once you choose one in the chat.</p>
      )}
      {document && [document.coverPage, document.standardTerms].map((blocks, section) => (
        <article key={section} className="sheet">
          {blocks.map((block, i) => (
            <PreviewBlock key={i} block={block} />
          ))}
        </article>
      ))}
    </section>
  );
}
