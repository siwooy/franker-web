/**
 * Where a club photo or video will go: one marker scribble inside a hand-drawn outline,
 * with a caption capsule. Video adds the drawn play ring. Never use a striped or solid
 * grey placeholder instead.
 */
export interface MediaPlaceholderProps {
  /** Caption capsule text, e.g. "photo · pond sample, 400x". @default 'photo' */
  caption?: string;
  /** Show the play ring. @default false */
  video?: boolean;
  /** 240 for a single item, 190 when a post carries several. @default 240 */
  height?: number;
  style?: React.CSSProperties;
}
export declare function MediaPlaceholder(props: MediaPlaceholderProps): JSX.Element;
