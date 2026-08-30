Structured club log — the format that makes Franker more than a photo feed.

```jsx
<LogTable title="water quality — site 2" date="fri 24 oct, 4:10pm"
  rows={[{k:'pH', v:'7.8 (was 7.4)'}, {k:'temperature', v:'14.2 °C'}]}
  signers="checked by ms. adeyemi" />
```
Units live in the value, never the key. Show the previous value in parentheses when it moved.
