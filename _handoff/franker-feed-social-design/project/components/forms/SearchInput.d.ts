/**
 * The rail's search field: outlined, hand radius, leading drawn magnifier.
 */
export interface SearchInputProps {
  /** @default 'search clubs, logs, people' */
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
  style?: React.CSSProperties;
}
export declare function SearchInput(props: SearchInputProps): JSX.Element;
