# Notes Sync

The offline sync layer of the Notes mobile app: the queue of changes made without a connection, the
local list the screens read, and the badge on the app icon that says how many changes are waiting.

## A deleted note comes back after the next sync

Support ticket #3317. A user on a train with a spotty connection renames the note "Pack charger" to
"Pack charger and cable", and a moment later deletes it. The first sync drops the connection halfway,
and the app icon shows 2 changes waiting. The user reconnects and syncs again. "Pack charger and
cable" is back in the list, and the server holds it too. A deleted note stays deleted on a device
that was online the whole time.

Expected: a note the user deleted is not on the list or on the server after the sync, however the
connection behaved on the way.

## What to send back

About 30-45 minutes. Open a pull request on your copy of this repository, as you would at work, with
a short description of what you changed and anything you noticed along the way.

## Running it

Node 22.12 or newer.

```
npm ci
npm test
```

The queue is `src/sync/queue.ts`, the list the screens read is `src/domain/`, and the badge on the
app icon is `src/badge/pending-badge.ts`. There is no device and no network in the tests: the server
is `InMemoryServer` in `src/sync/transport.ts`.
