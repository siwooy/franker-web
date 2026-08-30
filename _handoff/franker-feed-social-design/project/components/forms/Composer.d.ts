/**
 * The full posting surface: club dropdown, contributor picker, textarea, staged
 * attachment list (multiple, mixed types), attachment chips + "more" menu, character
 * counter and the PlaneButton. Self-contained state — hand it data and a callback.
 * @startingPoint section="Feed" subtitle="Post composer with attachments" viewport="700x420"
 */
export interface ComposerPayload {
  text: string;
  club?: string;
  items: { kind: string; label: string }[];
  contributors: string[];
}
export interface ComposerProps {
  /** Signed-in member's name (avatar initial). @default 'mira okonjo' */
  author?: string;
  /** Clubs the member may post to. */
  clubs?: string[];
  /** Currently selected club. */
  club?: string;
  onClubChange?: (club: string) => void;
  /** Members offered in the contributor picker. */
  members?: string[];
  /** Character limit. @default 280 */
  limit?: number;
  /** Fired after the plane animation is triggered. */
  onPost?: (payload: ComposerPayload) => void;
  style?: React.CSSProperties;
}
export declare function Composer(props: ComposerProps): JSX.Element;
