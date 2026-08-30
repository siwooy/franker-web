The only slider in the system. Drag, click-to-seek and arrow keys all work.

```jsx
<Slider label="tiles per row" min={2} max={5} value={cols}
  valueLabel={String(cols)} onChange={setCols} />

<Slider min={0} max={42} value={pos} valueLabel="0:18 / 0:42" onChange={setPos} />
```

Labels are lowercase; put the readout in `valueLabel`, never inside the track. Bare
sliders (no label) are right for video scrubbers. Do not restyle a native
`input[type=range]` instead — the track is an SVG stroke on purpose.
