/**
 * One row of the left rail. Hover inverts the row to explosive gray; the active row
 * sits on a white tint at weight 800. Labels are lowercase and hidden when compact.
 */
export interface NavItemProps {
  label: string;
  /** Glyph name. @default 'feed' */
  icon?: string;
  /** @default false */
  active?: boolean;
  /** Icon-only mode for the 78px rail (viewport < 1180px). @default false */
  compact?: boolean;
  /** Which hand radius to use — alternate down the list. @default 'a' */
  radius?: 'a' | 'b' | 'c' | 'd';
  onClick?: (e: React.MouseEvent) => void;
  href?: string;
}
export declare function NavItem(props: NavItemProps): JSX.Element;
