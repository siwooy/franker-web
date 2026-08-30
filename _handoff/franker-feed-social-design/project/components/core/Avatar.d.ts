/**
 * Squarish hand-drawn avatar blob showing initials. Clubs get two letters on
 * explosive gray; people get one letter on alpine grey. Never a circle.
 */
export interface AvatarProps {
  /** Club or person name — initials are derived from it. */
  name?: string;
  /** club = 46px 2-letter dark, person = 44px 1-letter grey, inline = 22px. @default 'person' */
  kind?: 'club' | 'person' | 'inline';
  /** Override the box size in px. */
  size?: number;
  /** Override the background. */
  tone?: string;
  /** 2px page-coloured ring, used inside stacks. @default false */
  ring?: boolean;
  style?: React.CSSProperties;
}
export declare function Avatar(props: AvatarProps): JSX.Element;
