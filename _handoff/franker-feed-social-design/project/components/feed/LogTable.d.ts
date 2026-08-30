/**
 * A club activity log: titled header with its date, key/value reading rows, and a
 * sign-off line ("checked by ms. adeyemi"). Keys are muted, values are weight 700.
 * @startingPoint section="Feed" subtitle="Activity log with readings" viewport="700x300"
 */
export interface LogRow { k: string; v: string }
export interface LogTableProps {
  /** Lowercase title, em dash for its subject: "water quality — site 2". @default 'activity log' */
  title?: string;
  /** e.g. "fri 24 oct, 4:10pm". */
  date?: string;
  rows?: LogRow[];
  /** Footer line: who checked or signed it. */
  signers?: string;
  style?: React.CSSProperties;
}
export declare function LogTable(props: LogTableProps): JSX.Element;
