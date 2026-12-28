package lock

import (
	"errors"
	"time"
)

// retryPause is the time between two tries of AcquireWait.
const retryPause = 20 * time.Millisecond

// AcquireWait takes the lock on path. While another holder has the lock,
// it tries again until wait is over. Then it gives ErrLocked.
func AcquireWait(path string, wait time.Duration) (*Lock, error) {
	deadline := time.Now().Add(wait)
	for {
		l, err := Acquire(path)
		if !errors.Is(err, ErrLocked) || !time.Now().Before(deadline) {
			return l, err
		}
		time.Sleep(retryPause)
	}
}
