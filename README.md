# Ridge Rush

Endless hill climb racing as a Free4Talk External App. Static files only.

Roads never end and hills grow with distance. Drive a road's target distance to
unlock the next one. Races are timed (60, 90 or 180 s): the farthest car wins.

## Publish

1. Copy this folder into a public GitHub repository as `ridge-rush/`.
2. Enable GitHub Pages: the app is at `https://USER.github.io/REPO/ridge-rush/`.
3. Test it in a room opened with `?app-store-dev=true` (App Store → Add New App).
4. Email free4talk.help@gmail.com, subject
   "Request to Publish an External App on Free4Talk":

       App Name: Ridge Rush
       App Description: Hill climb racing: clear levels, earn coins, upgrade your car and race people in your room.
       GitHub Username:
       GitHub Repository:
       App Path: ridge-rush
       Contact Email:

## Notes

- The app's OWNER hosts the lobby. If they leave, another player takes over.
- Races need 2 players with the app open (not mid-level). Prizes: 100 / 60 / 30, then 10.
- Flips: let go of GAS in the air and press it again (backflip), or press BRAKE (front flip).
- Stunts pay only if you land them. After updating, everyone should reopen the app.
- Progress is saved in this browser only, encrypted (AES-GCM, see `store.js`).
  Hand-edited saves are rejected. A skilled player can still cheat, since there is
  no server, and coins sent between players cannot be verified.
- No sound, names, ads or payments.
- `npm test` has a bot drive every level.
- Crashes are simulated: the wreck tumbles on its roof and cage, a hard hit can
  tear off a wheel, and the driver keeps the speed they had at impact.
- `npm test` also runs `test/crash.js`.

