package app

import (
	"crypto/sha256"
	"encoding/hex"
	"path/filepath"
)

// InstanceID gives the single instance id of the data folder. The default folder
// keeps the id "essayapp". Each other folder gets its own id, so that the demo
// can run while the own app is open (007 research R12).
func InstanceID(dataDir, defaultDir string) string {
	dir := filepath.Clean(dataDir)
	if dir == filepath.Clean(defaultDir) {
		return "essayapp"
	}
	sum := sha256.Sum256([]byte(dir))
	return "essayapp-" + hex.EncodeToString(sum[:4])
}
