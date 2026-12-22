// Prints every Go file given with calls added that report each line as it runs, as JSON { file: source }.
// Used by scripts/run-course.js to compare the "trace" of a lesson with the real run, line by line.
//
// A report looks like this: @@step ["kind","line","function","true or false",["name","value","type"],...]
// The boxes are all variables the function has at that moment, in the order they were made. Kinds:
//
//	step   a line that has run; the check of an if or a for; a switch, a case, a default
//	call   a line that calls a function of this program, before it does (back: when it is done)
//	round  a new round of a "for {" or a "for ... range"
//	enter  the first line of a function, leave: its last }
//
// "back?" and "leave" may be left out of a trace, and so may the "enter" of main.
package main

import (
	"encoding/json"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"sort"
	"strings"
)

const helpers = `
func traceStep(kind string, line int, in string, boxes ...any) { traceReport(kind, line, in, "", boxes) }

func traceCheck(line int, in string, ok bool, boxes ...any) bool {
	traceReport("step", line, in, fmt.Sprint(ok), boxes)
	return ok
}

func traceValue[T any](line int, in string, value T, boxes ...any) T {
	traceReport("step", line, in, "", boxes)
	return value
}

func traceReport(kind string, line int, in, ok string, boxes []any) {
	text := fmt.Sprintf("%q,\"%d\",%q,%q", kind, line, in, ok)
	for i := 0; i < len(boxes); i += 2 {
		value := fmt.Sprintf("%v", boxes[i+1])
		if s, isText := boxes[i+1].(string); isText {
			value = fmt.Sprintf("%q", s)
		}
		text += fmt.Sprintf(",[%q,%q,\"%T\"]", boxes[i], value, boxes[i+1])
	}
	fmt.Println("@@step [" + text + "]")
}
`

type insert struct {
	at   int
	text string
}

type tracer struct {
	files   *token.FileSet
	inserts []insert
	own     map[string]bool // functions of this program
	imports map[string]bool
	in      string // the function we are in
}

func (t *tracer) line(p token.Pos) int { return t.files.Position(p).Line }

func (t *tracer) add(p token.Pos, text string) {
	t.inserts = append(t.inserts, insert{t.files.Position(p).Offset, text})
}

func boxes(names []string) string {
	var b strings.Builder
	for _, n := range names {
		fmt.Fprintf(&b, ", %q, %s", n, n)
	}
	return b.String()
}

func (t *tracer) step(kind string, line int, names []string) string {
	return fmt.Sprintf("traceStep(%q, %d, %q%s)", kind, line, t.in, boxes(names))
}

func (t *tracer) wrap(helper string, line int, e ast.Expr, names []string) {
	t.add(e.Pos(), fmt.Sprintf("%s(%d, %q, ", helper, line, t.in))
	t.add(e.End(), boxes(names)+")")
}

// isOwn: a call of a function or method that is written in this program
func (t *tracer) isOwn(n ast.Node) bool {
	c, ok := n.(*ast.CallExpr)
	if !ok {
		return false
	}
	switch f := c.Fun.(type) {
	case *ast.Ident:
		return t.own[f.Name]
	case *ast.SelectorExpr:
		x, ok := f.X.(*ast.Ident)
		return !ok || !t.imports[x.Name]
	}
	return false
}

func (t *tracer) callsOwn(n ast.Node) bool {
	found := false
	ast.Inspect(n, func(x ast.Node) bool {
		if _, isFunc := x.(*ast.FuncLit); isFunc {
			return false
		}
		found = found || t.isOwn(x)
		return !found
	})
	return found
}

func with(names []string, more ...ast.Expr) []string {
	out := append([]string{}, names...)
	for _, e := range more {
		if id, ok := e.(*ast.Ident); ok && id.Name != "_" {
			known := false
			for _, n := range out {
				known = known || n == id.Name
			}
			if !known {
				out = append(out, id.Name)
			}
		}
	}
	return out
}

func made(names []string, s ast.Stmt) []string {
	switch x := s.(type) {
	case *ast.AssignStmt:
		if x.Tok == token.DEFINE {
			return with(names, x.Lhs...)
		}
	case *ast.DeclStmt:
		for _, spec := range x.Decl.(*ast.GenDecl).Specs {
			if v, ok := spec.(*ast.ValueSpec); ok {
				for _, id := range v.Names {
					names = with(names, id)
				}
			}
		}
	}
	return names
}

func (t *tracer) block(list []ast.Stmt, names []string) {
	for _, s := range list {
		names = t.statement(s, names)
	}
}

// statement adds the reports for one statement and returns the variables that exist after it
func (t *tracer) statement(s ast.Stmt, names []string) []string {
	line := t.line(s.Pos())
	switch x := s.(type) {
	case *ast.IfStmt:
		inner := names
		if x.Init != nil {
			inner = made(inner, x.Init)
		}
		t.wrap("traceCheck", line, x.Cond, inner)
		t.block(x.Body.List, inner)
		if x.Else != nil {
			if b, ok := x.Else.(*ast.BlockStmt); ok {
				t.block(b.List, inner)
			} else {
				t.statement(x.Else, inner)
			}
		}
	case *ast.ForStmt:
		inner := names
		if x.Init != nil {
			inner = made(inner, x.Init)
		}
		if x.Cond != nil {
			t.wrap("traceCheck", line, x.Cond, inner)
		} else {
			t.add(x.Body.Lbrace+1, t.step("round", line, inner)+"; ")
		}
		t.block(x.Body.List, inner)
	case *ast.RangeStmt:
		inner := names
		if x.Tok == token.DEFINE {
			inner = with(inner, x.Key)
			if x.Value != nil {
				inner = with(inner, x.Value)
			}
		}
		t.add(x.Body.Lbrace+1, t.step("round", line, inner)+"; ")
		t.block(x.Body.List, inner)
	case *ast.SwitchStmt:
		if x.Tag != nil {
			t.wrap("traceValue", line, x.Tag, names)
		}
		for _, c := range x.Body.List {
			c := c.(*ast.CaseClause)
			if c.List == nil {
				t.add(c.Colon+1, " "+t.step("step", t.line(c.Pos()), names)+"; ")
			} else if x.Tag != nil {
				t.wrap("traceValue", t.line(c.Pos()), c.List[0], names)
			} else {
				t.wrap("traceCheck", t.line(c.Pos()), c.List[0], names)
			}
			t.block(c.Body, names)
		}
	case *ast.BlockStmt:
		t.block(x.List, names)
	case *ast.ReturnStmt, *ast.BranchStmt:
		kind := "step"
		if t.callsOwn(s) {
			kind = "call"
		}
		t.add(s.Pos(), t.step(kind, line, names)+"; ")
	default:
		after := made(names, s)
		if !t.callsOwn(s) {
			t.add(s.End(), "; "+t.step("step", line, after))
			return after
		}
		back := "back"
		if e, ok := s.(*ast.ExprStmt); ok && t.isOwn(e.X) {
			back = "back?" // nothing new to see when a call on its own is done
		}
		t.add(s.Pos(), t.step("call", line, names)+"; ")
		t.add(s.End(), "; "+t.step(back, line, after))
		return after
	}
	return names
}

func traced(path string) string {
	source, err := os.ReadFile(path)
	if err != nil {
		panic(err)
	}
	t := tracer{files: token.NewFileSet(), own: map[string]bool{}, imports: map[string]bool{}}
	f, err := parser.ParseFile(t.files, path, source, 0)
	if err != nil {
		panic(err)
	}
	for _, i := range f.Imports {
		p := strings.Trim(i.Path.Value, `"`)
		t.imports[p[strings.LastIndex(p, "/")+1:]] = true
	}
	for _, d := range f.Decls {
		if fn, ok := d.(*ast.FuncDecl); ok && fn.Recv == nil {
			t.own[fn.Name.Name] = true
		}
	}
	for _, d := range f.Decls {
		fn, ok := d.(*ast.FuncDecl)
		if !ok {
			continue
		}
		t.in = fn.Name.Name
		var names []string
		lists := []*ast.FieldList{fn.Recv, fn.Type.Params}
		for _, l := range lists {
			if l == nil {
				continue
			}
			for _, field := range l.List {
				for _, id := range field.Names {
					names = with(names, id)
				}
			}
		}
		t.add(fn.Body.Lbrace+1, t.step("enter", t.line(fn.Pos()), names)+"; ")
		t.block(fn.Body.List, names)
		if fn.Type.Results == nil {
			t.add(fn.Body.Rbrace, t.step("leave", t.line(fn.Body.Rbrace), nil)+"\n")
		}
	}
	// in the order of the source; at the same place in the order they were added
	sort.SliceStable(t.inserts, func(i, j int) bool { return t.inserts[i].at < t.inserts[j].at })
	var out strings.Builder
	last := 0
	for _, i := range t.inserts {
		out.Write(source[last:i.at])
		out.WriteString(i.text)
		last = i.at
	}
	out.Write(source[last:])
	return out.String() + helpers
}

func main() {
	all := map[string]string{}
	for _, p := range os.Args[1:] {
		all[p] = traced(p)
	}
	b, _ := json.Marshal(all)
	fmt.Println(string(b))
}
