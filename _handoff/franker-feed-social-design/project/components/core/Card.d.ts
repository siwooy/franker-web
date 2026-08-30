/**
 * Outlined rail card: 1.5px alpine border, hand-drawn radius, white-tint surface,
 * optional icon + lowercase title. There is no shadow variant — by design.
 * @startingPoint section="Core" subtitle="Outlined rail card" viewport="700x220"
 */
export interface CardProps {
  /** Lowercase section title, e.g. "coming up". */
  title?: string;
  /** Glyph shown before the title. */
  icon?: string;
  children?: React.ReactNode;
  /** @default 'lg' */
  radius?: 'lg' | 'md';
  /** @default true */
  padded?: boolean;
  style?: React.CSSProperties;
}
export declare function Card(props: CardProps): JSX.Element;
