// PDF spike for research R1 (2026-12-26). Not product code.
// Build: gcc pdf-print.c -o pdf-print $(pkg-config --cflags --libs webkit2gtk-4.1 gtk+-unix-print-3.0)
// Run:   DISPLAY=:1 ./pdf-print in.html /abs/out.pdf
#include <webkit2/webkit2.h>
#include <gtk/gtkunixprint.h>
static const char *out;
static void finished(WebKitPrintOperation *op, gpointer d){ g_print("finished\n"); gtk_main_quit(); }
static void failed(WebKitPrintOperation *op, GError *e, gpointer d){ g_print("failed: %s\n", e->message); }
static GtkPrinter *pdfp=NULL;
static gboolean pick(GtkPrinter *p, gpointer d){ if(gtk_printer_is_virtual(p) && gtk_printer_accepts_pdf(p) && !pdfp){ pdfp=g_object_ref(p); g_print("printer: %s\n", gtk_printer_get_name(p)); } return FALSE; }
static void loaded(WebKitWebView *v, WebKitLoadEvent ev, gpointer d){
  if(ev!=WEBKIT_LOAD_FINISHED) return;
  gtk_enumerate_printers(pick,NULL,NULL,TRUE);
  GtkPrintSettings *s=gtk_print_settings_new();
  gtk_print_settings_set_printer(s, gtk_printer_get_name(pdfp));
  gtk_print_settings_set(s, GTK_PRINT_SETTINGS_OUTPUT_FILE_FORMAT, "pdf");
  gchar *uri=g_filename_to_uri(out,NULL,NULL);
  gtk_print_settings_set(s, GTK_PRINT_SETTINGS_OUTPUT_URI, uri);
  GtkPageSetup *ps=gtk_page_setup_new(); gtk_page_setup_set_paper_size(ps, gtk_paper_size_new(GTK_PAPER_NAME_A4));
  WebKitPrintOperation *op=webkit_print_operation_new(v);
  webkit_print_operation_set_print_settings(op,s); webkit_print_operation_set_page_setup(op,ps);
  g_signal_connect(op,"finished",G_CALLBACK(finished),NULL); g_signal_connect(op,"failed",G_CALLBACK(failed),NULL);
  webkit_print_operation_print(op);
}
int main(int argc,char**argv){ gtk_init(&argc,&argv); out=argv[2];
  gchar *html; g_file_get_contents(argv[1],&html,NULL,NULL);
  GtkWidget *w=gtk_offscreen_window_new(); WebKitWebView *v=WEBKIT_WEB_VIEW(webkit_web_view_new());
  webkit_settings_set_allow_file_access_from_file_urls(webkit_web_view_get_settings(v),TRUE); webkit_settings_set_hardware_acceleration_policy(webkit_web_view_get_settings(v),WEBKIT_HARDWARE_ACCELERATION_POLICY_NEVER);
  gtk_container_add(GTK_CONTAINER(w),GTK_WIDGET(v)); gtk_widget_show_all(w);
  g_signal_connect(v,"load-changed",G_CALLBACK(loaded),NULL);
  webkit_web_view_load_html(v,html,"file:///");
  gtk_main(); return 0; }
