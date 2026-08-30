/**
 * Small outlined pill: composer attachment types, staged uploads (dashed), filters.
 * @startingPoint section="Core" subtitle="Attachment and filter chips" viewport="700x120"
 */
export interface ChipProps {
  children?: React.ReactNode;
  /** Leading glyph name. */
  icon?: string;
  /** Explosive-gray border + raised surface. @default false */
  selected?: boolean;
  /** Dashed border = staged, not yet uploaded. @default false */
  dashed?: boolean;
  onClick?: () => void;
  /** Renders a trailing "remove" action. */
  onRemove?: () => void;
  style?: React.CSSProperties;
}
export declare function Chip(props: ChipProps): JSX.Element;
