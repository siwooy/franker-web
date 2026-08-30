The system's button — filled primary that inverts on hover, plus outlined "quiet" chips.

```jsx
<Button variant="primary" size="lg" icon="pen">post</Button>
<Button variant="quiet" size="sm" icon="photo">photo</Button>
<Button variant="secondary">following</Button>
```

Labels are always lowercase. Use `quiet` for composer attachment chips and utility
controls, `ghost` for feed action buttons, `secondary` for an active/"following" state.
