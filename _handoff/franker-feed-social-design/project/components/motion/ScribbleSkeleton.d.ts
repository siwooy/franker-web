/**
 * Franker's loading state: marker scribbles that draw themselves in on the brand
 * curve, hold, then swipe away from the start, staggered per element. Use this
 * instead of any grey block or shimmer placeholder.
 * @startingPoint section="Motion" subtitle="Scribble loading rows" viewport="700x400"
 */
export interface ScribbleSkeletonProps {
  /** How many placeholder rows to draw. @default 3 */
  rows?: number;
  /** Include the tall media scribble in the first row. @default true */
  media?: boolean;
  style?: React.CSSProperties;
}
export declare function ScribbleSkeleton(props: ScribbleSkeletonProps): JSX.Element;
