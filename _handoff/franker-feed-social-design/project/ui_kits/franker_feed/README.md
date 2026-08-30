# UI kit — franker feed

A click-through recreation of the franker school-club product, composed entirely from the
components in `components/`. Recreated from `Franker Feed.dc.html` at the project root.

## Screens

| Screen | Reached by | What it shows |
| --- | --- | --- |
| `FeedScreen` | nav → **feed** | sticky header, for you / your clubs tabs, composer, scribble skeleton on load, club posts with mixed attachments |
| `ClubScreen` | nav → **clubs** | club header (scribble banner, 62px club avatar, follow + sessions), posts / logs & files tabs |
| `LogsScreen` | nav → **logs** | every activity log and attachment across your clubs, grouped by club |

`Shell.jsx` owns the three-column frame: 270px nav (78px icon rail under 1180px), 640px
feed, 340px rail (hidden under 1060px).

## Things worth trying

- Type in the composer and press **post**: the plane flies inside the button, and ~2.3s
  later the new row drops in and a second plane crashes into its club avatar.
- **preview loading** in the feed header replays the scribble skeleton.
- Follow a club in **explore clubs** — it appears in the composer's *posting to* dropdown
  and in the *your clubs* tab.
- Tap a contributor stack to open the per-person follow panel.

Data lives in `data.js` (`window.FRANKER_DATA`) — placeholder clubs, members and readings.
