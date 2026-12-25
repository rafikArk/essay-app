//go:build linux && webkit2_41

package spell

/*
#cgo pkg-config: webkit2gtk-4.1
#include <stdlib.h>
#include <webkit2/webkit2.h>

// Runs on the GTK main thread. Wails uses the default web context.
static gboolean apply_spelling(gpointer data) {
	const gchar *languages[] = {data, NULL};
	WebKitWebContext *context = webkit_web_context_get_default();
	webkit_web_context_set_spell_checking_languages(context, languages);
	webkit_web_context_set_spell_checking_enabled(context, TRUE);
	free(data);
	return G_SOURCE_REMOVE;
}

static void set_spelling(char *dictionary) {
	g_idle_add(apply_spelling, dictionary);
}
*/
import "C"

// The C code frees the string.
func setSpelling(dictionary string) {
	C.set_spelling(C.CString(dictionary))
}
