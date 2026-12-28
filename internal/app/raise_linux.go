package app

/*
#cgo linux pkg-config: gtk+-3.0
#include <gtk/gtk.h>
#include <gdk/gdkx.h>

static gboolean essayRaise(gpointer unused) {
	GList *list = gtk_window_list_toplevels();
	for (GList *l = list; l != NULL; l = l->next) {
		GtkWindow *window = GTK_WINDOW(l->data);
		GtkWidget *widget = GTK_WIDGET(window);
		if (gtk_window_get_window_type(window) != GTK_WINDOW_TOPLEVEL ||
		    gtk_window_get_transient_for(window) != NULL || !gtk_widget_get_visible(widget)) {
			continue;
		}
		GdkWindow *gdk = gtk_widget_get_window(widget);
		if (gdk == NULL || !GDK_IS_X11_WINDOW(gdk)) {
			continue;
		}
		// The server time needs property change events, or it waits for ever.
		gdk_window_set_events(gdk, gdk_window_get_events(gdk) | GDK_PROPERTY_CHANGE_MASK);
		gtk_window_present_with_time(window, gdk_x11_get_server_time(gdk));
	}
	g_list_free(list);
	return G_SOURCE_REMOVE;
}

static void essayQueueRaise(void) { g_idle_add(essayRaise, NULL); }
*/
import "C"

// raise gives the window the focus on X11. A window manager such as mutter does not raise
// a window for gtk_window_present, because that call has the time of the last user input
// in this window (009 research R10). On Wayland, raise does nothing.
func raise() { C.essayQueueRaise() }
