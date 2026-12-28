package lock

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"syscall"
	"testing"
	"time"
)

func TestSecondLockFails(t *testing.T) {
	path := filepath.Join(t.TempDir(), "data", "library.db.lock")

	first, err := Acquire(path)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := Acquire(path); !errors.Is(err, ErrLocked) {
		t.Fatalf("second Acquire: got %v, want ErrLocked", err)
	}

	if err := first.Release(); err != nil {
		t.Fatal(err)
	}
	again, err := Acquire(path)
	if err != nil {
		t.Fatalf("Acquire after Release: %v", err)
	}
	again.Release()
}

func TestLockFileIsPrivate(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("Windows has no Unix permission bits")
	}
	dir := filepath.Join(t.TempDir(), "data")
	l, err := Acquire(filepath.Join(dir, "library.db.lock"))
	if err != nil {
		t.Fatal(err)
	}
	defer l.Release()

	for path, want := range map[string]os.FileMode{dir: 0o700, filepath.Join(dir, "library.db.lock"): 0o600} {
		info, err := os.Stat(path)
		if err != nil {
			t.Fatal(err)
		}
		if got := info.Mode().Perm(); got != want {
			t.Errorf("%s: mode %o, want %o", path, got, want)
		}
	}
}

func TestErrorMapping(t *testing.T) {
	// The codes of Linux, and the codes of Windows for ERROR_INVALID_FUNCTION,
	// ERROR_NOT_SUPPORTED, and ERROR_ACCESS_DENIED.
	unsupported := []error{syscall.ENOLCK, syscall.EOPNOTSUPP, syscall.ENOSYS, syscall.EINVAL}
	locked, other := error(syscall.EWOULDBLOCK), error(syscall.EACCES)
	if runtime.GOOS == "windows" {
		unsupported = []error{syscall.Errno(1), syscall.Errno(50)}
		locked, other = syscall.Errno(33), syscall.Errno(5)
	}
	for _, cause := range unsupported {
		got := mapError(cause)
		if !errors.Is(got, ErrUnsupported) || !errors.Is(got, cause) || errors.Is(got, ErrLocked) {
			t.Errorf("%v: got %v, want ErrUnsupported with the cause", cause, got)
		}
	}
	if got := mapError(locked); !errors.Is(got, ErrLocked) {
		t.Errorf("%v: got %v, want ErrLocked", locked, got)
	}
	if got := mapError(other); got != other {
		t.Errorf("%v: got %v, want no change", other, got)
	}
}

func TestAcquireWaitAfterRelease(t *testing.T) {
	path := filepath.Join(t.TempDir(), "app.json.lock")
	first, err := Acquire(path)
	if err != nil {
		t.Fatal(err)
	}
	released := make(chan error, 1)
	time.AfterFunc(60*time.Millisecond, func() { released <- first.Release() })

	second, err := AcquireWait(path, 5*time.Second)
	if err != nil {
		t.Fatalf("AcquireWait: %v", err)
	}
	defer second.Release()
	if err := <-released; err != nil {
		t.Fatal(err)
	}
}

func TestAcquireWaitStops(t *testing.T) {
	path := filepath.Join(t.TempDir(), "app.json.lock")
	held, err := Acquire(path)
	if err != nil {
		t.Fatal(err)
	}
	defer held.Release()

	const wait = 100 * time.Millisecond
	start := time.Now()
	if _, err := AcquireWait(path, wait); !errors.Is(err, ErrLocked) {
		t.Fatalf("got %v, want ErrLocked", err)
	}
	if got := time.Since(start); got < wait {
		t.Errorf("stopped after %v, want %v", got, wait)
	}
}
