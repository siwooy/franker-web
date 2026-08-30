/**
 * Franker's slider — a hand-drawn track with a squarish thumb that tilts while dragged.
 * Never expose a native range input: the browser thumb and track break the brand.
 * @startingPoint section="Forms" subtitle="Hand-drawn slider" viewport="700x160"
 */
export interface SliderProps {
  /** Current value. @default 50 */
  value?: number;
  /** @default 0 */
  min?: number;
  /** @default 100 */
  max?: number;
  /** Snap increment. @default 1 */
  step?: number;
  /** Lowercase label above the track, e.g. "tiles per row". */
  label?: string;
  /** Right-aligned readout, e.g. "0:18 / 0:42" or "4". */
  valueLabel?: string;
  onChange?: (value: number) => void;
  disabled?: boolean;
  style?: React.CSSProperties;
}
export declare function Slider(props: SliderProps): JSX.Element;
