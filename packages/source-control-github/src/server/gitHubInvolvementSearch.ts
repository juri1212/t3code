export type GitHubSearchType = "ISSUE" | "ISSUE_ADVANCED";

/**
 * Search terms for rows matching any of the qualifiers, and the search that reads them. Only
 * GitHub's advanced search takes an OR, and Enterprise Server has it from 3.17 on, so everything
 * that needs no OR stays on the search every server has.
 */
export function involvementSearch(qualifiers: ReadonlyArray<string>): {
  readonly terms: ReadonlyArray<string>;
  readonly type: GitHubSearchType;
} {
  return qualifiers.length > 1
    ? { terms: [`(${qualifiers.join(" OR ")})`], type: "ISSUE_ADVANCED" }
    : { terms: qualifiers, type: "ISSUE" };
}
