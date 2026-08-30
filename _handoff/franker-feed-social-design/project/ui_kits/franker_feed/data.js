window.FRANKER_DATA = {
  me: { name: 'mira okonjo', handle: '@mira', role: 'year 11 · optics team' },
  members: ['dev arora', 'lena hofmann', 'toby ruiz', 'priya n.', 'sam ok', 'nadia serif', 'huy tran', 'ms. adeyemi'],
  clubs: [
    { name: 'science club', meta: '64 members · lab B, wednesdays', joined: true },
    { name: 'rocketry crew', meta: '18 members · field trials', joined: true },
    { name: 'water watch', meta: '22 members · millbrook creek', joined: true },
    { name: 'astronomy society', meta: '31 members · roof deck, fridays', joined: false },
    { name: 'robotics guild', meta: '27 members · workshop 3', joined: false }
  ],
  sessions: [
    { when: 'tue 3:30 · lab B', what: 'motor static test', note: 'science club · bring safety glasses' },
    { when: 'thu lunch · room 12', what: 'data crunch session', note: 'water team · samples, weeks 1–4' },
    { when: 'sat 9:00 · millbrook creek', what: 'field sampling trip', note: 'permission slips due friday' }
  ],
  posts: [
    { id: 1, club: 'rocketry crew', time: '12m', people: ['dev arora', 'toby ruiz', 'huy tran'],
      text: 'fin can is finally straight. we shimmed the launch lug with cardstock and re-checked alignment against the body tube three times.',
      items: [{ kind: 'photo', caption: 'photo · fin can alignment' }, { kind: 'photo', caption: 'photo · launch lug shim' }],
      counts: { replies: 6, boosts: 3, likes: 24 } },
    { id: 2, club: 'water watch', time: '48m', people: ['lena hofmann', 'sam ok'],
      text: 'week 4 sampling at millbrook creek. pH is drifting up again after the rain. raw numbers attached.',
      items: [
        { kind: 'log', title: 'water quality — site 2', date: 'fri 24 oct, 4:10pm', signers: 'checked by ms. adeyemi',
          rows: [{ k: 'pH', v: '7.8 (was 7.4)' }, { k: 'temperature', v: '14.2 °C' }, { k: 'turbidity', v: '11 NTU' }, { k: 'dissolved O₂', v: '8.1 mg/L' }] },
        { kind: 'file', name: 'site2-week4-readings.csv', meta: 'csv · 4 kB · 96 rows' },
        { kind: 'photo', caption: 'photo · sampling point, 4:05pm' }
      ],
      counts: { replies: 11, boosts: 8, likes: 41 }, liked: true },
    { id: 3, club: 'rocketry crew', time: '2h', people: ['toby ruiz', 'dev arora', 'priya n.', 'nadia serif'],
      text: 'static fire from tuesday. audio is loud, turn it down before you press play.',
      items: [{ kind: 'video', caption: 'video · 0:42' }, { kind: 'video', caption: 'video · slow motion, 0:12' }],
      counts: { replies: 19, boosts: 14, likes: 88 }, boosted: true },
    { id: 4, club: 'science club', time: '4h', people: ['ms. adeyemi'],
      text: 'spectroscopy worksheet for next week. print it or fill it in on a tablet, either is fine.',
      items: [{ kind: 'file', name: 'spectroscopy-worksheet-v2.pdf', meta: 'pdf · 240 kB · 3 pages' },
              { kind: 'file', name: 'emission-lines-reference.png', meta: 'png · 1.1 MB' }],
      counts: { replies: 3, boosts: 21, likes: 35 } },
    { id: 5, club: 'astronomy society', time: '6h', people: ['priya n.'],
      text: 'does anyone have a spare 50mm lens holder? mine cracked and the spare drawer is empty. will return it by friday.',
      items: [], counts: { replies: 9, boosts: 2, likes: 12 } },
    { id: 6, club: 'science club', time: '9h', people: ['sam ok', 'nadia serif'],
      text: 'pond water at 400x. the rotifer on the left was still going after twenty minutes under the lamp.',
      items: [{ kind: 'photo', caption: 'photo · pond sample, 400x' }],
      counts: { replies: 15, boosts: 6, likes: 63 } }
  ]
};
