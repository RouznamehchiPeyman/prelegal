/** The documents Prelegal can create. `templates.ts` loads them at build time. */

export interface Field {
  label: string;
  required: boolean;
  /** Another field that makes this one required once it is filled. */
  requiredWith?: string;
  /** Plain one-line text if left out. */
  kind?: "long" | "date" | "usState" | "term";
  maxLength?: number;
  maxLines?: number;
  default?: string;
  /** The word that means "no time limit" for a term. */
  openEnded?: string;
}

export interface DocumentType {
  id: string;
  name: string;
  version: string | null;
  sourceUrl: string;
  /** Roles that start the ids of each party's fields, e.g. `provider` in `providerName`. */
  parties: string[];
  fields: Record<string, Field>;
  standardTerms: string;
  /** Only the Mutual NDA comes with a cover page. */
  coverPage?: string;
}

export type Library = Record<string, DocumentType>;

/** Values by field id. Documents share ids, so a value carries over between them. */
export type Values = Record<string, string>;
