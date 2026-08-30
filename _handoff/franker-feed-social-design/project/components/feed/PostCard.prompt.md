The feed row. Club first, contributors second — never the other way round.

```jsx
<PostCard club="water watch" time="48m" people={['lena hofmann','sam ok']}
  text="week 4 sampling at millbrook creek."
  items={[{ kind:'log', title:'water quality — site 2', rows:[{k:'pH', v:'7.8'}] },
          { kind:'file', name:'site2-week4-readings.csv', meta:'csv · 4 kB · 96 rows' }]}
  counts={{ replies: 11, boosts: 8, likes: 41 }} liked />
```

Set `landing` on a newly posted row for ~1.3s so the paper plane crashes into its club
avatar. Actions are reply / boost / like / share; toggled ones get a `--wash` plate.
