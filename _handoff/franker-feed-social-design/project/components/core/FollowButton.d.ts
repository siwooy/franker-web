/**
 * Follow / following toggle. Filled when not following, outlined once followed —
 * the same pill is used for clubs (in post headers) and people (in the panel).
 */
export interface FollowButtonProps {
  /** @default false */
  following?: boolean;
  /** sm = post header pill, md = rail row. @default 'sm' */
  size?: 'sm' | 'md';
  onClick?: () => void;
  style?: React.CSSProperties;
}
export declare function FollowButton(props: FollowButtonProps): JSX.Element;
