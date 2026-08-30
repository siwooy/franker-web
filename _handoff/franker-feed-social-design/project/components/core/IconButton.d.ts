/**
 * A borderless 34px icon-only control — post overflow menus, inline utilities.
 */
export interface IconButtonProps {
  /** Glyph name. @default 'dots' */
  name?: string;
  /** @default 18 */
  size?: number;
  /** Accessible label. */
  label?: string;
  /** Keeps the hover skin applied. @default false */
  active?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
}
export declare function IconButton(props: IconButtonProps): JSX.Element;
