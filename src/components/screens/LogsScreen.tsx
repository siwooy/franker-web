import { FileRow, LogCard } from '@/components/feed/PostCard';
import { Avatar } from '@/components/primitives/Avatar';
import { EmptyCard } from '@/components/primitives/Controls';
import { names, since } from '@/lib/format';
import { clubById, flat, personById, useFranker } from '@/state/store';
import { C } from '@/styles/theme';

/** every activity log posted to a club, newest first */
export function LogsScreen() {
  const { data } = useFranker();
  const logs = flat(data.posts, ['log']);

  if (!logs.length) {
    return (
      <EmptyCard
        title="no activity logs yet"
        note="attach an activity log to a post and it lands here, ready for an advisor to check."
      />
    );
  }

  return (
    <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 22 }}>
      {logs.map((x) => {
        const club = clubById(data, x.post.clubId);
        const who = x.post.personIds.map((id) => personById(data, id)?.name || '').filter(Boolean);
        return (
          <div key={x.it.id}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                marginBottom: 9,
                flexWrap: 'wrap',
              }}
            >
              <Avatar
                name={club?.name || ''}
                club
                fileId={club?.avatarId}
                size={28}
                radius="10px 8px 11px 9px"
              />
              <span style={{ fontSize: 14, fontWeight: 800 }}>{club?.name}</span>
              <span style={{ fontSize: 13, color: C.quietText }}>
                · {since(x.post.createdAt)} · {names(who)}
              </span>
            </div>
            <LogCard it={x.it} />
          </div>
        );
      })}
    </div>
  );
}

/** every attachment posted to a club */
export function FilesScreen() {
  const { data } = useFranker();
  const files = flat(data.posts, ['file']);

  if (!files.length) {
    return (
      <EmptyCard
        title="no attachments yet"
        note="worksheets, readings and anything else you attach to a post collects here."
      />
    );
  }

  return (
    <div style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 10 }}>
      {files.map((x) => (
        <div key={x.it.id} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <FileRow it={x.it} />
          <div style={{ fontSize: 12, fontWeight: 700, color: C.quietText, paddingLeft: 4 }}>
            {clubById(data, x.post.clubId)?.name} · {since(x.post.createdAt)}
          </div>
        </div>
      ))}
    </div>
  );
}
