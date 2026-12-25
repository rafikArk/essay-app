# Contract: Wails events

Go emits events with `runtime.EventsEmit(ctx, name, payload)`. The frontend listens with `EventsOn` in `frontend/src/lib/api/events.ts` only.
Event names use the form `<area>:<name>`. Payloads are JSON objects.

| Event | Direction | Payload | When | Frontend action |
|---|---|---|---|---|
| `app:flush-request` | Go to frontend | `{}` | The writer closes the window. `OnBeforeClose` stops the close. | Flush the saver. If all saves pass, call `App.CloseNow()`. If a save fails, call `App.CancelClose()` before the dialog shows (FR-040). If the writer wants to quit, call `App.CloseNow()`. Go quits after 5 s with no answer. |
| `library:changed` | Go to frontend | `{ "kind": "group" \| "sheet", "ids": number[] }` | After each committed library change (create, rename, move, style, star, trash, restore, delete, duplicate, meta update). Not after `SaveContent`. | Reload the affected list. Feature 004 import uses the same event. |
| `system:color-scheme` | Go to frontend | `{ "scheme": "light" \| "dark" }` | The XDG portal reports a new `color-scheme`. | If the theme setting is `system`, switch the theme. |
| `storage:error` | Go to frontend | `{ "code": string, "detail": string }` | A background write fails (for example settings). Content saves report errors through their Promise. | Show the storage banner. |

**Rules**

- The frontend registers all listeners before the first bound call.
- Go emits no event during `SaveContent`. The Promise result is enough.
- Later features add events with their own area prefix (`history:`, `export:`). They do not change the payloads above.
