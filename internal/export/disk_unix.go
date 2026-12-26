//go:build !windows

package exporter

import "syscall"

// errDiskFull is the error of a write on a full disk.
const errDiskFull = syscall.ENOSPC
