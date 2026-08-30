/**
 * An attachment posted to a club: drawn page glyph, filename, "pdf · 240 kB · 3 pages"
 * metadata, and a "get" button that inverts on hover.
 */
export interface FileRowProps {
  /** Real filename, lowercase with hyphens. @default 'attachment.pdf' */
  name?: string;
  /** Type · size · extent, joined with middle dots. */
  meta?: string;
  /** Button label. @default 'get' */
  action?: string;
  onAction?: () => void;
  style?: React.CSSProperties;
}
export declare function FileRow(props: FileRowProps): JSX.Element;
