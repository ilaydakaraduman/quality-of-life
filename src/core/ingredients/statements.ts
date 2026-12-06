/**
 * Label statements that follow an ingredient list and are not ingredients themselves
 * (SPEC C3): the "Contains:" allergen statement and cross-contact ("may contain",
 * "processed in a facility with", "made on shared equipment with") statements.
 * "May contain one or more of the following: …" lists possible ingredients, not cross-contact.
 */
const CROSS_CONTACT_PHRASE =
  "(?:may\\s+(?:also\\s+)?contain(?:\\s+traces\\s+of)?|(?:processed|manufactured|made|produced|packaged|packed)\\s+(?:in|on|at)\\s+(?:a\\s+|the\\s+same\\s+)?(?:shared\\s+)?(?:facility|facilities|plant|equipment|lines?))";
const NOT_CROSS_CONTACT = "(?!\\s*(?:one\\s+or\\s+more|less\\s+than|\\d))";

/** A list segment that starts a cross-contact statement. */
export const CROSS_CONTACT_START = new RegExp(`^${CROSS_CONTACT_PHRASE}${NOT_CROSS_CONTACT}`);
/** A list segment that starts the "Contains:" allergen statement. */
export const CONTAINS_START = /^contains\s*:/;

const CROSS_CONTACT_ANYWHERE = new RegExp(`(?:^|[^a-z])${CROSS_CONTACT_PHRASE}${NOT_CROSS_CONTACT}([^.]*)`, "g");
const CONTAINS_ANYWHERE = /(?:^|[^a-z])contains\s*:([^.]*)/g;

export interface StatementTexts {
  contains: string[];
  crossContact: string[];
}

/** The text of every "Contains:" and cross-contact statement in a raw ingredient text. */
export function extractStatements(text: string): StatementTexts {
  const lower = text.toLowerCase();
  return {
    contains: [...lower.matchAll(CONTAINS_ANYWHERE)].map((m) => String(m[1])),
    crossContact: [...lower.matchAll(CROSS_CONTACT_ANYWHERE)].map((m) => String(m[1])),
  };
}
