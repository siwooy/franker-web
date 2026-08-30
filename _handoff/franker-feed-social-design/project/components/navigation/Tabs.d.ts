/**
 * Full-width feed tabs with a 3px underline. Lowercase labels; the inactive underline
 * stays visible as a soft hairline.
 */
export interface TabsProps {
  /** Lowercase labels, e.g. ['for you', 'your clubs']. */
  items?: string[];
  /** Currently selected label. */
  value?: string;
  onChange?: (item: string) => void;
  style?: React.CSSProperties;
}
export declare function Tabs(props: TabsProps): JSX.Element;
