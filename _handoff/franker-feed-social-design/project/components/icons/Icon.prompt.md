Renders one glyph from Franker's hand-drawn icon set — use it anywhere an icon is needed.

```jsx
<Icon name="photo" size={16} />
<Icon name="like" filled color="var(--explosive-gray)" />
<Icon name="dots" size={18} />
```

23 names (see `IconName`). Icons inherit `currentColor`, so colour them by setting `color`
on the parent button. Sizes in use: 21 nav, 17–18 feed actions, 15–16 inline chips.
`name="dots"` is the only always-filled glyph.
