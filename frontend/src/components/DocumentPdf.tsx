import {
  Document,
  Font,
  Link,
  Page,
  pdf,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import { DISCLAIMER, type LegalDocument } from "@/lib/document";
import type { Block, Run } from "@/lib/markdown";

const LONG_WORD = 24;
/** Height of a US Letter page in points. */
const PAGE_HEIGHT = 792;

/** Split a long word after punctuation, or anywhere if it has none. */
function splitLongWord(word: string): string[] {
  return word
    .split(/(?<=[/@._-])/)
    .flatMap((part) => (part.length <= LONG_WORD ? [part] : Array.from(part)));
}

/** Load the fonts from `baseUrl`: a site path in the browser, a folder in tests. */
export function registerFonts(baseUrl = "/fonts") {
  Font.register({
    family: "Tinos",
    fonts: [
      { src: `${baseUrl}/Tinos-Regular.ttf`, fontWeight: 400 },
      { src: `${baseUrl}/Tinos-Bold.ttf`, fontWeight: 700 },
    ],
  });
  // Don't hyphenate, but let long words such as email addresses wrap. No hyphen
  // is added, because it would look like part of the address.
  Font.registerHyphenationCallback((word) =>
    word.length <= LONG_WORD
      ? [word]
      : splitLongWord(word).map((string) => ({ string, hyphen: null })),
  );
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 46,
    paddingBottom: 54,
    paddingHorizontal: 62,
    fontFamily: "Tinos",
    fontSize: 10,
    lineHeight: 1.3,
  },
  heading1: { fontSize: 18, fontWeight: 700, lineHeight: 1.2, marginBottom: 10 },
  heading2: { fontSize: 10, fontWeight: 700, marginBottom: 4 },
  heading3: { fontSize: 11.5, fontWeight: 700, marginTop: 5, marginBottom: 1 },
  paragraph: { marginBottom: 5 },
  hint: { fontSize: 8.5, color: "#555555", marginBottom: 3 },
  row: { flexDirection: "row", marginBottom: 5 },
  rowText: { flex: 1 },
  clauseNumber: { width: 29 },
  box: { width: 9, height: 9, borderWidth: 0.8, marginTop: 2, marginRight: 7, padding: 1.5 },
  boxFill: { flex: 1, backgroundColor: "#000000" },
  table: { marginTop: 6, marginBottom: 10 },
  // Rows draw their own top border, overlapping the one above, so that a table
  // split across pages is closed on both.
  tableRow: {
    flexDirection: "row",
    minHeight: 19,
    borderTopWidth: 0.6,
    borderLeftWidth: 0.6,
    marginTop: -0.6,
  },
  signatureRow: { minHeight: 32 },
  cell: { flex: 1, paddingVertical: 2.5, paddingHorizontal: 4, borderRightWidth: 0.6, borderBottomWidth: 0.6 },
  labelCell: { flex: 0.72 },
  answerCell: { flex: 2 },
  bold: { fontWeight: 700 },
  term: { backgroundColor: "#e9f5fb" },
  link: { color: "#000000" },
  // react-pdf drops this dynamic text if it has a height or is placed from the bottom.
  pageNumber: {
    position: "absolute",
    top: 750,
    left: 62,
    right: 62,
    textAlign: "center",
    fontSize: 8.5,
  },
  disclaimer: {
    position: "absolute",
    top: 763,
    left: 62,
    right: 62,
    textAlign: "center",
    fontSize: 8,
    color: "#555555",
  },
});

/** Subclauses line up with the text of the clause above. */
const CLAUSE_INDENTS = [0, 0, 29, 58];
const HEADING_STYLES = [styles.heading1, styles.heading2, styles.heading3];

function Runs({ runs }: { runs: Run[] }) {
  return runs.map((run, i) => {
    if (run.href) {
      return (
        <Link key={i} src={run.href} style={styles.link}>
          {run.text}
        </Link>
      );
    }
    if (run.kind === "hint") {
      return <Text key={i} style={styles.hint}>{`\n${run.text}`}</Text>;
    }
    return (
      <Text key={i} style={[run.kind === "bold" ? styles.bold : {}, run.term ? styles.term : {}]}>
        {run.text}
      </Text>
    );
  });
}

function PdfBlock({ block }: { block: Block }) {
  switch (block.type) {
    case "heading":
      return (
        <Text style={HEADING_STYLES[block.level - 1]} minPresenceAhead={40}>
          <Runs runs={block.runs} />
        </Text>
      );
    case "paragraph":
    case "hint":
      return (
        <Text style={styles[block.type]}>
          <Runs runs={block.runs} />
        </Text>
      );
    case "checkbox":
      return (
        <View style={styles.row} wrap={false}>
          <View style={styles.box}>{block.checked && <View style={styles.boxFill} />}</View>
          <Text style={styles.rowText}>
            <Runs runs={block.runs} />
          </Text>
        </View>
      );
    case "clause":
      return (
        <View
          style={[styles.row, { marginLeft: CLAUSE_INDENTS[block.depth] }]}
          wrap={false}
          // A title without text has only one run. Keep it on the same page as its first clause.
          minPresenceAhead={block.runs.length === 1 && block.depth < 2 ? 150 : undefined}
        >
          <Text style={styles.clauseNumber}>{block.number}</Text>
          <Text style={styles.rowText}>
            <Runs runs={block.runs} />
          </Text>
        </View>
      );
    case "table":
      return (
        // Keep a signature table whole if it fits on a page, and otherwise split it between
        // rows. `wrap={false}` on the table would cut off one taller than a page.
        // Instead the first row asks for the rest to follow it. react-pdf only
        // honours that if something comes before the row, hence the empty View.
        <View style={styles.table}>
          <View />
          {block.rows.map((row, r) => (
            <View
              key={r}
              wrap={false}
              minPresenceAhead={r === 0 && !block.answers ? PAGE_HEIGHT : undefined}
              style={[styles.tableRow, row[0][0]?.text === "Signature" ? styles.signatureRow : {}]}
            >
              {row.map((cell, c) => (
                <View key={c} style={[
                    styles.cell,
                    c === 0 ? styles.labelCell : block.answers ? styles.answerCell : {},
                  ]}>
                  <Text style={r === 0 ? styles.bold : {}}>
                    <Runs runs={cell} />
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      );
  }
}

export function DocumentPdf({ document }: { document: LegalDocument }) {
  return (
    <Document title={document.title} language="en-US">
      {[document.coverPage, document.standardTerms].map((blocks, section) => (
        <Page key={section} size="LETTER" style={styles.page}>
          {blocks.map((block, i) => (
            <PdfBlock key={i} block={block} />
          ))}
          <Text
            fixed
            style={styles.pageNumber}
            render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          />
          <Text fixed style={styles.disclaimer}>
            {DISCLAIMER}
          </Text>
        </Page>
      ))}
    </Document>
  );
}

export function createPdf(document: LegalDocument): Promise<Blob> {
  registerFonts();
  return pdf(<DocumentPdf document={document} />).toBlob();
}
