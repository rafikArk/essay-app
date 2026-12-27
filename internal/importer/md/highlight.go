package md

import (
	"github.com/yuin/goldmark/ast"
	"github.com/yuin/goldmark/parser"
	"github.com/yuin/goldmark/text"
)

// The syntax ==text== is not in goldmark. This parser follows its strikethrough parser.

var kindHighlight = ast.NewNodeKind("Highlight")

type highlightNode struct{ ast.BaseInline }

func (n *highlightNode) Kind() ast.NodeKind            { return kindHighlight }
func (n *highlightNode) Dump(source []byte, level int) { ast.DumpHelper(n, source, level, nil, nil) }

type highlightDelimiters struct{}

func (highlightDelimiters) IsDelimiter(b byte) bool { return b == '=' }
func (highlightDelimiters) OnMatch(int) ast.Node    { return &highlightNode{} }
func (highlightDelimiters) CanOpenCloser(opener, closer *parser.Delimiter) bool {
	return opener.Char == closer.Char
}

type highlightParser struct{}

func (highlightParser) Trigger() []byte { return []byte{'='} }

// Parse reads a run of exactly two "=".
func (highlightParser) Parse(_ ast.Node, block text.Reader, pc parser.Context) ast.Node {
	before := block.PrecendingCharacter()
	line, segment := block.PeekLine()
	node := parser.ScanDelimiter(line, before, 2, highlightDelimiters{})
	if node == nil || node.OriginalLength != 2 || before == '=' {
		return nil
	}
	node.Segment = segment.WithStop(segment.Start + node.OriginalLength)
	block.Advance(node.OriginalLength)
	pc.PushDelimiter(node)
	return node
}
