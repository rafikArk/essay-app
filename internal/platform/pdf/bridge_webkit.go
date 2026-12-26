//go:build linux && webkit2_41

// Package pdf prints an HTML page to a PDF file with WebKitGTK (research R1 and R4).
package pdf

/*
#cgo pkg-config: webkit2gtk-4.1 gtk+-unix-print-3.0
#include <stdlib.h>
#include <string.h>
#include <webkit2/webkit2.h>
#include <gtk/gtkunixprint.h>

// One print job. The Go caller, the GTK side, and the printer search each hold a
// reference, so a late callback never reads freed memory.
typedef struct {
	gint refs;
	char *html, *uri, *error;
	gboolean letter, finishing, done;
	GMutex mutex;
	GCond cond;
	guint timer;
	GtkWidget *window;
	WebKitWebView *view;
	WebKitPrintOperation *operation;
	char *printer;
} Job;

static void job_unref(Job *job) {
	if (!g_atomic_int_dec_and_test(&job->refs))
		return;
	g_free(job->html);
	g_free(job->uri);
	g_free(job->error);
	g_free(job->printer);
	g_mutex_clear(&job->mutex);
	g_cond_clear(&job->cond);
	g_free(job);
}

// Destroys the view outside of its own signals, then wakes the Go caller.
static gboolean job_close(gpointer data) {
	Job *job = data;
	if (job->timer)
		g_source_remove(job->timer);
	if (job->operation) {
		g_signal_handlers_disconnect_by_data(job->operation, job);
		g_object_unref(job->operation);
	}
	if (job->view)
		g_signal_handlers_disconnect_by_data(job->view, job);
	if (job->window)
		gtk_widget_destroy(job->window);
	g_mutex_lock(&job->mutex);
	job->done = TRUE;
	g_cond_signal(&job->cond);
	g_mutex_unlock(&job->mutex);
	job_unref(job);
	return G_SOURCE_REMOVE;
}

// The first call ends the job. A NULL message means success, if no error came before.
static void job_finish(Job *job, const char *message) {
	if (message && !job->error)
		job->error = g_strdup(message);
	if (job->finishing)
		return;
	job->finishing = TRUE;
	g_idle_add(job_close, job);
}

static void on_failed(WebKitPrintOperation *operation, GError *error, gpointer data) {
	Job *job = data;
	// The "finished" signal comes after this one.
	if (!job->error)
		job->error = g_strdup(error->message);
}

static void on_finished(WebKitPrintOperation *operation, gpointer data) {
	job_finish(data, NULL);
}

static gboolean pick_printer(GtkPrinter *printer, gpointer data) {
	Job *job = data;
	// The name of the GTK file printer is translated, so the search never uses it.
	if (!job->printer && gtk_printer_is_virtual(printer) && gtk_printer_accepts_pdf(printer))
		job->printer = g_strdup(gtk_printer_get_name(printer));
	return job->printer != NULL;
}

static void print_page(gpointer data) {
	Job *job = data;
	if (!job->finishing && !job->printer)
		job_finish(job, "no printer that makes a PDF file");
	if (!job->finishing) {
		GtkPrintSettings *settings = gtk_print_settings_new();
		gtk_print_settings_set_printer(settings, job->printer);
		gtk_print_settings_set(settings, GTK_PRINT_SETTINGS_OUTPUT_FILE_FORMAT, "pdf");
		gtk_print_settings_set(settings, GTK_PRINT_SETTINGS_OUTPUT_URI, job->uri);

		GtkPageSetup *setup = gtk_page_setup_new();
		GtkPaperSize *size = gtk_paper_size_new(job->letter ? GTK_PAPER_NAME_LETTER : GTK_PAPER_NAME_A4);
		gtk_page_setup_set_paper_size(setup, size);
		gtk_paper_size_free(size);
		// WebKit does not apply the margin of the @page rule, so the setup gives it.
		gtk_page_setup_set_top_margin(setup, 20, GTK_UNIT_MM);
		gtk_page_setup_set_bottom_margin(setup, 20, GTK_UNIT_MM);
		gtk_page_setup_set_left_margin(setup, 20, GTK_UNIT_MM);
		gtk_page_setup_set_right_margin(setup, 20, GTK_UNIT_MM);

		job->operation = webkit_print_operation_new(job->view);
		webkit_print_operation_set_print_settings(job->operation, settings);
		webkit_print_operation_set_page_setup(job->operation, setup);
		g_signal_connect(job->operation, "failed", G_CALLBACK(on_failed), job);
		g_signal_connect(job->operation, "finished", G_CALLBACK(on_finished), job);
		g_object_unref(settings);
		g_object_unref(setup);
		webkit_print_operation_print(job->operation);
	}
	job_unref(job);
}

static void on_load(WebKitWebView *view, WebKitLoadEvent event, gpointer data) {
	Job *job = data;
	if (event != WEBKIT_LOAD_FINISHED || job->finishing)
		return;
	// The search does not block the window. print_page runs when it ends.
	g_atomic_int_inc(&job->refs);
	gtk_enumerate_printers(pick_printer, job, print_page, FALSE);
}

static gboolean on_load_failed(WebKitWebView *view, WebKitLoadEvent event, gchar *uri,
		GError *error, gpointer data) {
	job_finish(data, error->message);
	return TRUE;
}

static void on_terminated(WebKitWebView *view, WebKitWebProcessTerminationReason reason, gpointer data) {
	job_finish(data, "the page process stopped");
}

static gboolean on_timeout(gpointer data) {
	Job *job = data;
	job->timer = 0;
	job_finish(job, "timeout");
	return G_SOURCE_REMOVE;
}

// Runs on the GTK main thread.
static gboolean job_start(gpointer data) {
	Job *job = data;
	job->window = gtk_offscreen_window_new();
	job->view = WEBKIT_WEB_VIEW(webkit_web_view_new());
	WebKitSettings *settings = webkit_web_view_get_settings(job->view);
	// Without this, a view with no screen surface cannot make a GL context.
	webkit_settings_set_hardware_acceleration_policy(settings, WEBKIT_HARDWARE_ACCELERATION_POLICY_NEVER);
	webkit_settings_set_enable_javascript(settings, FALSE);
	// The desktop text scale raises the screen DPI, and WebKit then makes all text larger.
	// The PDF must not change with it (US1 scenario 5), so the zoom cancels it.
	double dpi = gdk_screen_get_resolution(gdk_screen_get_default());
	if (dpi > 0)
		webkit_web_view_set_zoom_level(job->view, 96 / dpi);
	g_signal_connect(job->view, "load-changed", G_CALLBACK(on_load), job);
	g_signal_connect(job->view, "load-failed", G_CALLBACK(on_load_failed), job);
	g_signal_connect(job->view, "web-process-terminated", G_CALLBACK(on_terminated), job);
	gtk_container_add(GTK_CONTAINER(job->window), GTK_WIDGET(job->view));
	gtk_widget_show_all(job->window);
	webkit_web_view_load_html(job->view, job->html, NULL);
	return G_SOURCE_REMOVE;
}

// Blocks until the job ends. The caller must not be the GTK main thread.
// It gives NULL on success. The caller frees the message.
static char *print_html(const char *html, const char *path, gboolean letter, guint seconds) {
	GError *error = NULL;
	char *uri = g_filename_to_uri(path, NULL, &error);
	if (!uri) {
		char *message = g_strdup(error->message);
		g_error_free(error);
		return message;
	}
	Job *job = g_new0(Job, 1);
	job->refs = 2;
	job->html = g_strdup(html);
	job->uri = uri;
	job->letter = letter;
	g_mutex_init(&job->mutex);
	g_cond_init(&job->cond);
	job->timer = g_timeout_add_seconds(seconds, on_timeout, job);
	g_idle_add(job_start, job);

	g_mutex_lock(&job->mutex);
	while (!job->done)
		g_cond_wait(&job->cond, &job->mutex);
	g_mutex_unlock(&job->mutex);
	char *message = job->error ? g_strdup(job->error) : NULL;
	job_unref(job);
	return message;
}

static void quit_loop(void) {
	g_idle_add((GSourceFunc)gtk_main_quit, NULL);
}
*/
import "C"

import (
	"errors"
	"os"
	"runtime"
	"unsafe"

	"essayapp/internal/apperr"
)

// Available tells that this build can make a PDF.
const Available = true

// seconds is the limit of one print. A 20,000-word essay needs about 2 seconds.
const seconds = 120

// Print writes the HTML page as a PDF file at path, which must be absolute. paper is
// "letter", or A4 for each other value. It needs a running GTK main loop, and the
// caller must not be on the thread of that loop.
func Print(html, path, paper string) error {
	cHTML, cPath := C.CString(html), C.CString(path)
	defer C.free(unsafe.Pointer(cHTML))
	defer C.free(unsafe.Pointer(cPath))
	letter := C.gboolean(0)
	if paper == "letter" {
		letter = 1
	}
	if message := C.print_html(cHTML, cPath, letter, seconds); message != nil {
		defer C.g_free(C.gpointer(message))
		return apperr.New(apperr.ExportPDF, C.GoString(message))
	}
	if info, err := os.Stat(path); err != nil || info.Size() == 0 {
		return apperr.New(apperr.ExportPDF, "the printer wrote no file")
	}
	return nil
}

// DefaultPaper gives "letter" or "a4" from the paper locale (FR-017).
func DefaultPaper() string {
	if C.GoString(C.gtk_paper_size_get_default()) == "na_letter" {
		return "letter"
	}
	return "a4"
}

// Run runs a GTK main loop on this thread while f runs. It is for tools and tests,
// which have no window. Call it from the main goroutine.
func Run(f func() error) error {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if C.gtk_init_check(nil, nil) == 0 {
		return errors.New("no display for GTK")
	}
	done := make(chan error, 1)
	go func() {
		done <- f()
		C.quit_loop()
	}()
	C.gtk_main()
	return <-done
}
