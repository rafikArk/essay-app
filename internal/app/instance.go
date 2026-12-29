package app

import (
	"crypto/sha256"
	"encoding/hex"
	"path/filepath"
	"runtime"
	"strings"
)

// InstanceID gives the single instance id of the library folder. The default folder
// keeps the id "essayapp". Each other folder gets its own id, so that each library and
// the demo can run at the same time (007 research R12, 009 research R9).
// The caller gives canonical paths.
func InstanceID(libraryDir, defaultDir string) string {
	return instanceID(libraryDir, defaultDir, runtime.GOOS == "windows")
}

// instanceID is InstanceID. With foldCase, the case of the paths has no effect.
func instanceID(libraryDir, defaultDir string, foldCase bool) string {
	dir, def := filepath.Clean(libraryDir), filepath.Clean(defaultDir)
	if foldCase {
		dir, def = strings.ToLower(dir), strings.ToLower(def)
	}
	if dir == def {
		return "essayapp"
	}
	sum := sha256.Sum256([]byte(dir))
	return "essayapp-" + hex.EncodeToString(sum[:4])
}
