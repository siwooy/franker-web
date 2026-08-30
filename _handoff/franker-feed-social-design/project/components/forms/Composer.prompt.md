The club composer — everything needed to make a post.

```jsx
<Composer clubs={myClubs} club={club} onClubChange={setClub}
  members={members} onPost={p => addPost(p)} />
```

Attachments stage as dashed rows and post together; "more" adds sketch / link / poll.
`onPost` fires immediately, but the feed should insert the new post ~2.3s later so the
paper plane lands on it (see `PlaneButton` and `PostCard.landing`).
