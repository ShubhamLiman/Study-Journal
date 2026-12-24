// Prints every Go file given with calls added that report each line as it runs, as JSON { file: source }.
// Used by scripts/run-course.js to compare the "trace" of a lesson with the real run, line by line.
//
// A report is one line, "@@step " and then JSON: { kind, line, in, ok?, vars }. "ok" is the answer of a check.
// "vars" are all variables the function has at that moment, in the order they were made, each as it is written
// in a lesson (see "trace" in README.md): a value, or the items of a list, the letters of a text (if the function
// looks at them one by one), the pairs of a map, the fields of a struct, the rows of a list of structs, or the box a
// pointer goes to, with "look" and "part". Kinds:
//
//	step   a line that has run; the check of an if or a for; a switch, a case, a default
//	call   a line that calls a function of this program, before it does (back: when it is done)
//	round  a new round of a "for {" or a "for ... range"
//	enter  the first line of a function, leave: its last }
//	later  the line of a "defer" once more, when the call it kept has run
//
// If a struct has pointers to its own kind, a report also has "nodes": all structs of that kind that a variable ever
// led to. In a program with a function that calls itself it has "depth": how many calls are open, with main as 1.
//
// A function that is written inside another one is followed too if it has several lines; "in" is the outer one.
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

const imports = `; import (
	traceJSON "encoding/json"
	traceFmt "fmt"
	traceReflect "reflect"
	traceSort "sort"
	traceStrings "strings"
)`

// "boxes" are pairs: a name and the address of its variable, or traceAt("prices") and the position the line looks at.
const helpers = `
type traceAt string

type traceLetters string // the name of a variable that is looked at letter by letter, if it is a text

type traceRound int // the rounds of a "range", from 0

// tracePlaces: the variables whose address is known, so that a pointer can say where it goes. They stay in here,
// so no address is used a second time.
var tracePlaces = map[any]tracePlace{}

type tracePlace struct{ name, in string }

// traceConst: a constant has no address, so this makes a copy that has one
func traceConst[T any](v T) *T { return &v }

// traceNodes: the pointers to structs that point to their own kind, in the order they came up, and their numbers
var traceNodes []traceReflect.Value
var traceNumbers = map[any]int{}

var traceDepth int

// traceLinks: the fields that point to the same kind of struct
func traceLinks(t traceReflect.Type) []int {
	links := []int{}
	if t.Kind() == traceReflect.Pointer && t.Elem().Kind() == traceReflect.Struct {
		for i := 0; i < t.Elem().NumField(); i++ {
			if t.Elem().Field(i).Type == t {
				links = append(links, i)
			}
		}
	}
	return links
}

func traceFind(p traceReflect.Value) {
	if p.IsNil() {
		return
	}
	p = traceReflect.ValueOf(p.Interface()) // the address itself, not the variable that holds it now
	if _, known := traceNumbers[p.Interface()]; !known {
		traceNumbers[p.Interface()] = len(traceNodes)
		traceNodes = append(traceNodes, p)
		for _, link := range traceLinks(p.Type()) {
			traceFind(p.Elem().Field(link))
		}
	}
}

// traceDrawn: { chain or tree: [value, number of the next node or nil, ...] for each node }
func traceDrawn() map[string]any {
	drawn := [][]any{}
	kind := "chain"
	for i := 0; i < len(traceNodes); i++ {
		node := traceNodes[i].Elem()
		links := traceLinks(traceNodes[i].Type())
		if len(links) == 2 {
			kind = "tree"
		}
		row := []any{traceText(node.Field(0))}
		for _, link := range links {
			traceFind(node.Field(link)) // it may be new
			if node.Field(link).IsNil() {
				row = append(row, nil)
			} else {
				row = append(row, traceNumbers[node.Field(link).Interface()])
			}
		}
		drawn = append(drawn, row)
	}
	return map[string]any{kind: drawn}
}

func traceStep(kind string, line int, in string, boxes ...any) { traceReport(kind, line, in, nil, boxes) }

func traceCheck(line int, in string, ok bool, boxes ...any) bool {
	traceReport("step", line, in, &ok, boxes)
	return ok
}

func traceValue[T any](line int, in string, value T, boxes ...any) T {
	traceReport("step", line, in, nil, boxes)
	return value
}

func traceText(v traceReflect.Value) string {
	switch v.Kind() {
	case traceReflect.String:
		return traceFmt.Sprintf("%q", v)
	case traceReflect.Func:
		return "a function"
	case traceReflect.Interface, traceReflect.Pointer:
		if v.IsNil() {
			return "nil"
		}
		if e, isError := v.Interface().(error); isError {
			return e.Error()
		}
		if v.Kind() == traceReflect.Interface {
			// Square{Side: 5}, as in the program
			text := traceStrings.ReplaceAll(traceFmt.Sprintf("%#v", v.Interface()), "main.", "")
			return traceStrings.NewReplacer(":", ": ", ", ", ", ").Replace(text)
		}
	}
	return traceFmt.Sprint(v)
}

func traceReport(kind string, line int, in string, ok *bool, boxes []any) {
	vars := []map[string]any{}
	made := map[string]map[string]any{}
	lists := map[string]traceReflect.Value{}
	for i := 0; i < len(boxes); i += 2 {
		if _, isLook := boxes[i].(traceAt); !isLook {
			tracePlaces[boxes[i+1]] = tracePlace{traceFmt.Sprint(boxes[i]), in}
		}
	}
	for i := 0; i < len(boxes); i += 2 {
		if at, isLook := boxes[i].(traceAt); isLook {
			traceLook(made[string(at)], boxes[i+1])
			continue
		}
		value := traceReflect.ValueOf(boxes[i+1]).Elem()
		name, byLetter := traceFmt.Sprint(boxes[i]), false
		if _, isLetters := boxes[i].(traceLetters); isLetters {
			byLetter = value.Kind() == traceReflect.String
		}
		box := map[string]any{"name": name, "type": value.Type().String()}
		vars = append(vars, box)
		made[name] = box
		switch {
		case byLetter:
			letters := []string{}
			for _, r := range value.String() {
				letters = append(letters, string(r))
			}
			box["letters"] = letters
		case len(traceLinks(value.Type())) > 0 && !value.IsNil():
			traceFind(value)
			box["node"] = traceNumbers[value.Interface()]
		case value.Kind() == traceReflect.Pointer && !value.IsNil():
			place, known := tracePlaces[value.Interface()]
			if !known {
				box["value"] = "an address"
				break
			}
			to := map[string]any{"name": place.name}
			if place.in != in {
				// a box of another function: its new content belongs to the report
				to["in"] = place.in
				if value.Elem().Kind() == traceReflect.Struct {
					to["fields"] = traceFields(value.Elem())
				} else {
					to["value"] = traceText(value.Elem())
				}
			}
			box["to"] = to
		case value.Kind() == traceReflect.Struct:
			box["fields"] = traceFields(value)
		case value.Kind() == traceReflect.Slice && value.Type().Elem().Kind() == traceReflect.Struct:
			columns, rows := []string{}, [][]string{}
			for j := 0; j < value.Type().Elem().NumField(); j++ {
				columns = append(columns, value.Type().Elem().Field(j).Name)
			}
			for j := 0; j < value.Len(); j++ {
				row := []string{}
				for _, f := range traceFields(value.Index(j)) {
					row = append(row, f[1])
				}
				rows = append(rows, row)
			}
			box["columns"], box["rows"] = columns, rows
		case value.Kind() == traceReflect.Slice:
			items := []string{}
			for j := 0; j < value.Len(); j++ {
				items = append(items, traceText(value.Index(j)))
			}
			box["items"] = items
			for _, other := range vars[:len(vars)-1] {
				if from, isPart := tracePart(value, lists[other["name"].(string)]); isPart {
					box["part"] = map[string]any{"of": other["name"], "from": from}
					break
				}
			}
			lists[name] = value
		case value.Kind() == traceReflect.Map:
			pairs := [][2]string{}
			for _, k := range value.MapKeys() {
				pairs = append(pairs, [2]string{traceText(k), traceText(value.MapIndex(k))})
			}
			traceSort.Slice(pairs, func(a, b int) bool { return pairs[a][0] < pairs[b][0] })
			box["pairs"] = pairs
		default:
			box["value"] = traceText(value)
		}
	}
	report := map[string]any{"kind": kind, "line": line, "in": in, "vars": vars}
	if ok != nil {
		report["ok"] = *ok
	}
	if len(traceNodes) > 0 {
		report["nodes"] = traceDrawn()
	}
	if traceDepth > 0 {
		report["depth"] = traceDepth
	}
	text, _ := traceJSON.Marshal(report)
	traceFmt.Println("@@step " + string(text))
}

func traceFields(v traceReflect.Value) [][2]string {
	fields := [][2]string{}
	for i := 0; i < v.NumField(); i++ {
		fields = append(fields, [2]string{v.Type().Field(i).Name, traceText(v.Field(i))})
	}
	return fields
}

// marks the place in a list or text, the key in a map or the field in a struct, if there is one
func traceLook(box map[string]any, at any) {
	var place any
	round, isRound := at.(traceRound)
	position, isInt := at.(int)
	switch {
	case box["pairs"] != nil:
		for _, p := range box["pairs"].([][2]string) {
			if !isRound && p[0] == traceText(traceReflect.ValueOf(at)) {
				place = p[0]
			}
		}
	case box["fields"] != nil:
		for _, f := range box["fields"].([][2]string) {
			if f[0] == at {
				place = f[0]
			}
		}
	case box["rows"] != nil:
		if isRound {
			position = int(round)
		}
		if (isRound || isInt) && position >= 0 && position < len(box["rows"].([][]string)) {
			place = position
		}
	case box["items"] != nil:
		if isRound {
			position = int(round)
		}
		if (isRound || isInt) && position >= 0 && position < len(box["items"].([]string)) {
			place = position
		}
	case box["letters"] != nil:
		// text[i] counts in bytes, and a letter such as é has more than one
		bytes := 0
		for i, l := range box["letters"].([]string) {
			if (isRound && i == int(round)) || (isInt && position >= bytes && position < bytes+len(l)) {
				place = i
			}
			bytes += len(l)
		}
	}
	look, _ := box["look"].([]any)
	for _, p := range look {
		if p == place {
			return
		}
	}
	if place != nil {
		box["look"] = append(look, place)
	}
}

// tracePart: does the list look at values of the other list, and from which position on?
func tracePart(list, of traceReflect.Value) (int, bool) {
	if !of.IsValid() || list.Type() != of.Type() || list.Len() == 0 || of.Len() == 0 {
		return 0, false
	}
	size := list.Type().Elem().Size()
	if size == 0 || list.Pointer() < of.Pointer() {
		return 0, false
	}
	from := int((list.Pointer() - of.Pointer()) / size)
	return from, from+list.Len() <= of.Len()
}
`

type insert struct {
	at   int
	text string
}

type tracer struct {
	files   *token.FileSet
	source  []byte
	inserts []insert
	own     map[string]bool // functions of this program
	imports map[string]bool
	in      string          // the function we are in
	letters map[string]bool // its variables that are looked at piece by piece
	consts  map[string]bool // its constants
	loops   []look          // the lists we go through with "range" right now
}

// look is a place in a list, text or map that a line looks at; "at" is Go code
type look struct{ name, at string }

func (t *tracer) line(p token.Pos) int { return t.files.Position(p).Line }

func (t *tracer) add(p token.Pos, text string) {
	t.inserts = append(t.inserts, insert{t.files.Position(p).Offset, text})
}

// boxes writes the variables, and the places that the code in n looks at
func (t *tracer) boxes(names []string, n ast.Node) string {
	var b strings.Builder
	known := map[string]bool{}
	for _, name := range names {
		known[name] = true
		kind := ""
		if t.letters[name] {
			kind = "traceLetters"
		}
		address := "&" + name
		if t.consts[name] {
			address = "traceConst(" + name + ")"
		}
		fmt.Fprintf(&b, ", %s(%q), %s", kind, name, address)
	}
	for _, l := range append(append([]look{}, t.loops...), t.looks(n)...) {
		if known[l.name] {
			fmt.Fprintf(&b, ", traceAt(%q), %s", l.name, l.at)
		}
	}
	return b.String()
}

// looks finds every list[i] in one line of code, when i can be worked out again without changing anything,
// and every thing.Field
func (t *tracer) looks(n ast.Node) []look {
	var found []look
	if n == nil {
		return nil
	}
	ast.Inspect(n, func(x ast.Node) bool {
		switch e := x.(type) {
		case *ast.FuncLit, *ast.BlockStmt:
			return false
		case *ast.SelectorExpr:
			if name, ok := e.X.(*ast.Ident); ok {
				found = append(found, look{name.Name, fmt.Sprintf("%q", e.Sel.Name)})
			}
		case *ast.IndexExpr:
			name, ok := e.X.(*ast.Ident)
			if ok && !t.callsAny(e.Index) {
				found = append(found, look{name.Name, t.code(e.Index)})
			}
		}
		return true
	})
	return found
}

// callsAny: a call of anything but len and string
func (t *tracer) callsAny(n ast.Node) bool {
	found := false
	ast.Inspect(n, func(x ast.Node) bool {
		if c, ok := x.(*ast.CallExpr); ok {
			f, isName := c.Fun.(*ast.Ident)
			found = found || !isName || (f.Name != "len" && f.Name != "string")
		}
		return !found
	})
	return found
}

func (t *tracer) code(n ast.Node) string {
	return string(t.source[t.files.Position(n.Pos()).Offset:t.files.Position(n.End()).Offset])
}

func (t *tracer) step(kind string, line int, names []string, n ast.Node) string {
	return fmt.Sprintf("traceStep(%q, %d, %q%s)", kind, line, t.in, t.boxes(names, n))
}

func (t *tracer) wrap(helper string, line int, e ast.Expr, names []string) {
	t.add(e.Pos(), fmt.Sprintf("%s(%d, %q, ", helper, line, t.in))
	t.add(e.End(), t.boxes(names, e)+")")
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

// literals follows the functions that are written inside a statement, if they have more than one line
func (t *tracer) literals(s ast.Stmt, names []string) {
	ast.Inspect(s, func(x ast.Node) bool {
		switch f := x.(type) {
		case *ast.BlockStmt:
			return false // its statements come on their own
		case *ast.FuncLit:
			if t.line(f.Pos()) != t.line(f.End()) {
				inner := names
				for _, field := range f.Type.Params.List {
					for _, id := range field.Names {
						inner = with(inner, id)
					}
				}
				t.block(f.Body.List, inner)
			}
			return false
		}
		return true
	})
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
	t.literals(s, names)
	switch x := s.(type) {
	case *ast.DeferStmt:
		// registered first, so it runs after the call that is kept
		t.add(s.Pos(), "defer "+t.step("later", line, names, nil)+"; ")
		t.add(s.End(), "; "+t.step("step", line, names, nil))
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
			t.add(x.Body.Lbrace+1, t.step("round", line, inner, nil)+"; ")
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
		// what we go through keeps its mark for the whole round
		before, count := t.loops, ""
		if of, ok := x.X.(*ast.Ident); ok && len(with(names, of)) == len(names) {
			round := fmt.Sprintf("traceRound%d", line)
			t.add(s.Pos(), "var "+round+" traceRound = -1; ")
			count = round + "++; "
			t.loops = append(append([]look{}, before...), look{of.Name, round})
			if key, ok := x.Key.(*ast.Ident); ok && key.Name != "_" {
				t.loops = append(t.loops, look{of.Name, key.Name})
			}
		}
		t.add(x.Body.Lbrace+1, count+t.step("round", line, inner, nil)+"; ")
		t.block(x.Body.List, inner)
		t.loops = before
	case *ast.SwitchStmt:
		if x.Tag != nil {
			t.wrap("traceValue", line, x.Tag, names)
		}
		for _, c := range x.Body.List {
			c := c.(*ast.CaseClause)
			if c.List == nil {
				t.add(c.Colon+1, " "+t.step("step", t.line(c.Pos()), names, nil)+"; ")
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
		t.add(s.Pos(), t.step(kind, line, names, s)+"; ")
	default:
		after := made(names, s)
		if !t.callsOwn(s) {
			t.add(s.End(), "; "+t.step("step", line, after, s))
			return after
		}
		back := "back"
		if e, ok := s.(*ast.ExprStmt); ok && t.isOwn(e.X) {
			back = "back?" // nothing new to see when a call on its own is done
		}
		t.add(s.Pos(), t.step("call", line, names, nil)+"; ")
		t.add(s.End(), "; "+t.step(back, line, after, s))
		return after
	}
	return names
}

func traced(path string) string {
	source, err := os.ReadFile(path)
	if err != nil {
		panic(err)
	}
	t := tracer{files: token.NewFileSet(), source: source, own: map[string]bool{}, imports: map[string]bool{}}
	f, err := parser.ParseFile(t.files, path, source, 0)
	if err != nil {
		panic(err)
	}
	for _, i := range f.Imports {
		p := strings.Trim(i.Path.Value, `"`)
		t.imports[p[strings.LastIndex(p, "/")+1:]] = true
	}
	t.add(f.Name.End(), imports)
	makers := map[string]bool{} // functions that give back a function
	for _, d := range f.Decls {
		if fn, ok := d.(*ast.FuncDecl); ok && fn.Recv == nil {
			t.own[fn.Name.Name] = true
			if r := fn.Type.Results; r != nil {
				_, makers[fn.Name.Name] = r.List[0].Type.(*ast.FuncType)
			}
		}
	}
	// next := newCounter(): next is a function of this program too
	ast.Inspect(f, func(x ast.Node) bool {
		if a, ok := x.(*ast.AssignStmt); ok && len(a.Lhs) == 1 && len(a.Rhs) == 1 {
			name, isName := a.Lhs[0].(*ast.Ident)
			if c, ok := a.Rhs[0].(*ast.CallExpr); ok && isName {
				if maker, ok := c.Fun.(*ast.Ident); ok && makers[maker.Name] {
					t.own[name.Name] = true
				}
			}
		}
		return true
	})
	recursive := false // is there a function that calls itself?
	for _, d := range f.Decls {
		if fn, ok := d.(*ast.FuncDecl); ok && fn.Recv == nil {
			ast.Inspect(fn.Body, func(x ast.Node) bool {
				if c, ok := x.(*ast.CallExpr); ok {
					id, isName := c.Fun.(*ast.Ident)
					recursive = recursive || (isName && id.Name == fn.Name.Name)
				}
				return true
			})
		}
	}
	for _, d := range f.Decls {
		fn, ok := d.(*ast.FuncDecl)
		if !ok {
			continue
		}
		t.in = fn.Name.Name
		t.letters, t.consts = map[string]bool{}, map[string]bool{}
		ast.Inspect(fn.Body, func(x ast.Node) bool {
			var of ast.Expr
			switch e := x.(type) {
			case *ast.GenDecl:
				for _, spec := range e.Specs {
					if v, ok := spec.(*ast.ValueSpec); ok && e.Tok == token.CONST {
						for _, id := range v.Names {
							t.consts[id.Name] = true
						}
					}
				}
			case *ast.IndexExpr:
				of = e.X
			case *ast.RangeStmt:
				of = e.X
			}
			if id, ok := of.(*ast.Ident); ok {
				t.letters[id.Name] = true
			}
			return true
		})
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
		if recursive {
			t.add(fn.Body.Lbrace+1, "traceDepth++; defer func() { traceDepth-- }(); ")
		}
		t.add(fn.Body.Lbrace+1, t.step("enter", t.line(fn.Pos()), names, nil)+"; ")
		t.block(fn.Body.List, names)
		if fn.Type.Results == nil {
			t.add(fn.Body.Rbrace, t.step("leave", t.line(fn.Body.Rbrace), nil, nil)+"\n")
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
