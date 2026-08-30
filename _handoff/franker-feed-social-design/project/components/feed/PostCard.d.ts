/**
 * One row of the franker feed. The CLUB leads (avatar, name, follow pill, time) and the
 * contributors sit underneath; attachments render in order beneath the text — photos,
 * videos, activity logs and files, mixed freely.
 * @startingPoint section="Feed" subtitle="Club post with attachments" viewport="700x520"
 */
export interface PostItem {
  kind: 'photo' | 'video' | 'log' | 'file';
  /** photo/video caption capsule. */
  caption?: string;
  /** log title / date / rows / signers. */
  title?: string; date?: string; rows?: { k: string; v: string }[]; signers?: string;
  /** file name / meta. */
  name?: string; meta?: string;
}
export interface PostCardProps {
  /** Club the post belongs to — the headline of the row. */
  club?: string;
  /** Relative time, e.g. "48m". */
  time?: string;
  text?: string;
  /** Contributors in credit order. */
  people?: string[];
  /** Attachments, rendered in order. */
  items?: PostItem[];
  /** { replies, boosts, likes } — raw to 999, then "1.2k". */
  counts?: Record<string, string | number>;
  liked?: boolean;
  boosted?: boolean;
  followingClub?: boolean;
  /** Map of person → following, for the contributor panel. */
  follows?: Record<string, boolean>;
  /** Plays the paper-plane crash + avatar impact. Set on a freshly posted row. @default false */
  landing?: boolean;
  onAction?: (key: 'replies' | 'boosts' | 'likes' | 'share') => void;
  onFollowClub?: () => void;
  onFollowPerson?: (name: string) => void;
  style?: React.CSSProperties;
}
export declare function PostCard(props: PostCardProps): JSX.Element;
