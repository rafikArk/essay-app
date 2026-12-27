package exporter

import "syscall"

// errDiskFull is ERROR_DISK_FULL, the error of a write on a full disk.
const errDiskFull = syscall.Errno(112)
