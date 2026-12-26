package docx

import (
	"strings"
)

// The codes of dropped content (004 data-model).
const (
	images         = "images"
	tables         = "tables"
	comments       = "comments"
	trackedChanges = "tracked_changes"
	textBoxes      = "text_boxes"
	charts         = "charts"
	equations      = "equations"
)

// droppedSet holds the codes of the content that the reader dropped or changed.
type droppedSet map[string]bool

func (d droppedSet) add(code string) { d[code] = true }

// codes gives the codes in the order of the data-model.
func (d droppedSet) codes() []string {
	var out []string
	for _, code := range []string{images, tables, comments, trackedChanges, textBoxes, charts, equations} {
		if d[code] {
			out = append(out, code)
		}
	}
	return out
}

// drawing reports a picture, a chart, or a text box. It gives the alternative text of a
// picture to keep, and it keeps the text boxes for later.
// It reads no picture data, so an external picture is never fetched (FR-034).
func (w *inlineWalk) drawing(e *element, keep func(alt string)) {
	var alt []string
	var picture, chart bool
	var visit func(*element)
	visit = func(e *element) {
		switch e.name {
		case "w:txbxContent":
			// The paragraphs of the box are read after the paragraph of its anchor.
			w.r.dropped.add(textBoxes)
			w.boxes = append(w.boxes, e)
			return
		case "mc:AlternateContent":
			if content := choose(e); content != nil {
				visit(content)
			}
			return
		case "docPr":
			alt = append(alt, e.attr("descr"))
		case "pic", "blip", "imagedata":
			picture = true
		case "chart":
			chart = true
		case "graphicData":
			picture = picture || strings.HasSuffix(e.attr("uri"), "/diagram")
		case "OLEObject":
			if strings.HasPrefix(e.attr("ProgID"), "Equation") {
				w.r.dropped.add(equations)
				return
			}
			picture = true
		}
		for _, k := range e.kids {
			visit(k)
		}
	}
	visit(e)
	if chart {
		w.r.dropped.add(charts)
	}
	if picture {
		w.r.dropped.add(images)
		if text := strings.Join(alt, ""); text != "" {
			keep(text)
		}
	}
}

// choose gives the branch of mc:AlternateContent that the reader reads: the first choice,
// except when only the fallback has text.
func choose(e *element) *element {
	choice, fallback := e.child("mc:Choice"), e.child("mc:Fallback")
	known := []string{"w:t", "w:txbxContent", "chart", "m:oMath", "w14:checkbox"}
	if choice == nil || fallback != nil && !choice.has(known...) && fallback.has("w:t") {
		return fallback
	}
	return choice
}
