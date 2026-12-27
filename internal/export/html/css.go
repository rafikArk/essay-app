package html

// The text fonts of the essay. Each stack holds both scripts (research R3).
const (
	stackLatin  = `"Noto Serif", "Noto Naskh Arabic", serif`
	stackArabic = `"Noto Naskh Arabic", "Noto Serif", serif`
)

// screenCSS is the fixed style of the export. It names the fonts and does not embed them
// (plan D3). It loads nothing.
const screenCSS = `body { max-width: 40em; margin: 2em auto; padding: 0 1em; line-height: 1.7; color: #000; background: #fff; }
h1, h2, h3, h4 { line-height: 1.35; }
h1, h2, h3, h4, p { white-space: pre-wrap; overflow-wrap: break-word; }
bdi { unicode-bidi: isolate; }
blockquote { margin: 1em 0; margin-inline: 0; padding-inline-start: 1em; border-inline-start: 3px solid #888; }
mark { background: #ffef8a; color: inherit; }
a { color: inherit; text-decoration: underline; }
li > p { margin: 0.3em 0; }
ul.tasks { list-style: none; }
ul.tasks > li > p:first-of-type { display: inline; }
.footnotes { border-top: 1px solid #888; margin-top: 2em; font-size: 0.9em; }
.back { text-decoration: none; }
@media print { .back { display: none; } body { max-width: none; margin: 0; padding: 0; } }
`

// arabicCSS gives the list and footnote numbers of an Arabic essay (plan D9).
const arabicCSS = `ol { list-style-type: arabic-indic; }
`
