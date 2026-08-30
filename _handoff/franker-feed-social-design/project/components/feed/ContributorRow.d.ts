/**
 * The contributor line under a club name: a two-face avatar stack plus a three-dot
 * chip, and the "&"-joined names. Tapping it opens the full list where each person can
 * be followed individually. Inline follow buttons are deliberately absent from the row.
 */
export interface ContributorRowProps {
  /** All contributors, in credit order. */
  names?: string[];
  /** Map of name → following. */
  follows?: Record<string, boolean>;
  onFollow?: (name: string) => void;
  style?: React.CSSProperties;
}
export declare function ContributorRow(props: ContributorRowProps): JSX.Element;
