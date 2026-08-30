/**
 * Franker's button. Primary is a filled explosive-gray block that inverts on hover;
 * quiet is the outlined alpine-grey control used for composer chips and utilities.
 * @startingPoint section="Core" subtitle="Primary, secondary, quiet, ghost" viewport="700x150"
 */
export interface ButtonProps {
  children?: React.ReactNode;
  /** @default 'primary' */
  variant?: 'primary' | 'secondary' | 'quiet' | 'ghost';
  /** sm = 32px chip, md = 43px control, lg = nav call to action. @default 'md' */
  size?: 'sm' | 'md' | 'lg';
  /** Icon name rendered before the label. */
  icon?: string;
  /** Icon name rendered after the label. */
  iconAfter?: string;
  /** Which hand-drawn corner set to use. @default 'md' */
  radius?: 'a' | 'b' | 'md' | 'pill';
  disabled?: boolean;
  onClick?: () => void;
  title?: string;
  type?: 'button' | 'submit';
  style?: React.CSSProperties;
}
export declare function Button(props: ButtonProps): JSX.Element;
