The only loading state in the system.

```jsx
{loading ? <ScribbleSkeleton rows={3} /> : <Feed posts={posts} />}
```
Runs ~2.8s per loop; give it at least one full cycle before swapping in content.
