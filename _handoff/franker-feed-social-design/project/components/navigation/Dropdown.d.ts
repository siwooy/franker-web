/**
 * Franker's menu — a hand-drawn trigger plus a 2px-outlined panel. Never a native
 * <select>: the option rows carry avatars and a drawn tick.
 * @startingPoint section="Navigation" subtitle="Club picker menu" viewport="700x260"
 */
export interface DropdownProps {
  /** Selected option label. */
  value?: string;
  /** Option labels, lowercase. */
  options?: string[];
  onChange?: (option: string) => void;
  /** Muted text before the trigger, e.g. "posting to". */
  label?: string;
  /** Small heading inside the panel, e.g. "your clubs". */
  groupLabel?: string;
  /** Show a club avatar in the trigger and each row. @default false */
  avatars?: boolean;
  /** Open upwards when the trigger sits low in the composer. @default 'bottom' */
  align?: 'bottom' | 'top';
  style?: React.CSSProperties;
}
export declare function Dropdown(props: DropdownProps): JSX.Element;
