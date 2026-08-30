The post button. Never replace it with a plain `Button` on a posting surface.

```jsx
<PlaneButton disabled={!canPost} onPost={submit} />
```
Timeline: wave 0–1.45s → plane 1.42–2.32s → "posted" 2.35s → unlock 3.7s.
Feed insertion belongs at ~2.32s, with `<PostCard landing />` on the new row.
