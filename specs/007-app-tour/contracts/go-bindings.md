# Contract: Go changes for 007

007 adds no bound service. It changes the 001 settings service and `main.go`.

## `settings.Service` (bound, 001)

| Method | Change |
|---|---|
| `Get()` | Returns `tourPosition`, `tourOffered`, and `tourDemo` ([data-model.md](../data-model.md)). Missing keys give the defaults. A bad stored value gives the default. |
| `Update(p SettingsPatch)` | Accepts `tourPosition` and `tourOffered` with the checks of the data model. `tourDemo` is not in the patch. |

Frontend wrappers in `lib/api/`: no new wrapper. `updateSettings` takes the new patch fields.

## Package functions (not bound)

| Function | Use |
|---|---|
| `settings.SetDemo(s *Service, m DemoMap) error` | `tools/demo` writes `tour.demo`. Checks: `SamplesDir` is absolute, `Langs` has `en` and `ar`, each id is greater than 0, `RewriteRef` is 12 characters of base 36, `SearchWord` is not empty. |
| `app.InstanceID(dataDir, defaultDir string) string` | Gives the single instance id (research R12). `main.go` calls it. |

## Events

None. The tour reads settings at start with `Get`.

## Tests (write first)

- `internal/settings`: round trip of each key, each `invalid_input` case, `TourOffered` false rejected, bad stored JSON gives the default, `SetDemo` checks.
- `internal/app`: `InstanceID` with the default folder, another folder, the same folder with a trailing separator, and a Windows path (in `datadir_windows_test.go`).
- `tools/demo`: the content checklist of [demo.md](demo.md), the originality test, and the fail-if-exists rule.
