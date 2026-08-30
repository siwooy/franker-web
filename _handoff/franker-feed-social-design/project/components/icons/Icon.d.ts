export type IconName =
  | 'feed' | 'search' | 'calendar' | 'photo' | 'video' | 'lines' | 'file'
  | 'person' | 'personPlus' | 'pen' | 'refresh' | 'trend' | 'reply' | 'boost'
  | 'like' | 'share' | 'download' | 'chevron' | 'check' | 'play' | 'plane'
  | 'link' | 'dots';

/**
 * The complete Franker hand-drawn glyph set. Never hand-roll a path or import an
 * icon library — every glyph the brand owns lives here.
 * @startingPoint section="Foundations" subtitle="Hand-drawn glyph set" viewport="700x200"
 */
export interface IconProps {
  /** Glyph name. @default 'feed' */
  name?: IconName;
  /** Rendered box in px. 17 in feed actions, 21 in nav, 15 in inline chips. @default 17 */
  size?: number;
  /** Stroke width. 2.05 default, 1.9 for large glyphs. @default 2.05 */
  stroke?: number;
  /** Fill the paths instead of stroking (used for 'like' when active). @default false */
  filled?: boolean;
  /** Any CSS colour; defaults to currentColor. */
  color?: string;
  style?: React.CSSProperties;
}
export declare function Icon(props: IconProps): JSX.Element;
