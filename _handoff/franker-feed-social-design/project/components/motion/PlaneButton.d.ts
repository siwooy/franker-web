/**
 * The post button and its flight, packaged together — brand-defining behaviour.
 * On press: a decaying hand-drawn sine wave draws at a constant rate while the button
 * window pans along it, a paper plane detaches from the pen head and climbs out of the
 * button, then "posted" fades in. The button stays locked for `duration`.
 * Insert the new post ~2.3s in so PostCard's landing animation catches the plane.
 * @startingPoint section="Motion" subtitle="Post button with paper-plane flight" viewport="700x120"
 */
export interface PlaneButtonProps {
  /** Resting label. @default 'post' */
  label?: string;
  /** Nothing to post yet. @default false */
  disabled?: boolean;
  /** How long the button stays in its flying state, ms. @default 3700 */
  duration?: number;
  /** Fired on press, at the start of the flight. */
  onPost?: () => void;
  style?: React.CSSProperties;
}
export declare function PlaneButton(props: PlaneButtonProps): JSX.Element;
