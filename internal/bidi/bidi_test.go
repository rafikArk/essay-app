package bidi

import (
	"encoding/json"
	"os"
	"reflect"
	"testing"
)

// The vectors are the same as the vectors of the Vitest suite of bidi.ts.
func TestFindSpans(t *testing.T) {
	data, err := os.ReadFile("../../testdata/bidi/cases.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		Name  string      `json:"name"`
		Lang  string      `json:"lang"`
		Text  string      `json:"text"`
		Spans [][3]string `json:"spans"`
	}
	if err := json.Unmarshal(data, &cases); err != nil {
		t.Fatal(err)
	}
	if len(cases) == 0 {
		t.Fatal("no cases")
	}
	for _, c := range cases {
		t.Run(c.Name, func(t *testing.T) {
			got := [][3]string{}
			for _, s := range FindSpans(c.Text, c.Lang) {
				got = append(got, [3]string{s.Kind, c.Text[s.From:s.To], s.Dir})
			}
			if !reflect.DeepEqual(got, c.Spans) {
				t.Errorf("text %q\n got %q\nwant %q", c.Text, got, c.Spans)
			}
		})
	}
}
