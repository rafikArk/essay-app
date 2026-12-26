package app

import "testing"

// guardOpener does nothing: a test cannot replace ShellExecute.
// A link that reaches it gives no error, so the refusal test still fails.
func guardOpener(*testing.T) func() { return func() {} }
