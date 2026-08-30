/**
 * Overlapping avatar stack, capped at two faces plus a three-dot chip. The cap is a
 * rule, not a default: contributor stacks never grow past two.
 */
export interface AvatarStackProps {
  /** Full list of names; only the first `max` render as faces. */
  names?: string[];
  /** @default 2 */
  max?: number;
  /** Click handler for the three-dot chip (opens the full list). */
  onMore?: () => void;
  /** Darkens the dots chip while its panel is open. @default false */
  moreActive?: boolean;
  style?: React.CSSProperties;
}
export declare function AvatarStack(props: AvatarStackProps): JSX.Element;
