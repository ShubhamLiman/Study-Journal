// Prints, for every Go file given, the language features and library names it uses, as JSON.
// Used by scripts/run-course.js to check that a lesson uses nothing that has not been taught yet.
package main

import (
	"encoding/json"
	"fmt"
	"go/ast"
	"go/parser"
	"go/token"
	"os"
	"regexp"
	"sort"
	"strings"
)

var verb = regexp.MustCompile(`%[+#]?[0-9]*(\.[0-9]+)?[a-zA-Z]`)

func features(path string) []string {
	f, err := parser.ParseFile(token.NewFileSet(), path, nil, 0)
	if err != nil {
		return []string{"PARSE " + err.Error()}
	}
	out := map[string]bool{}
	add := func(s string) { out[s] = true }
	imp := map[string]bool{}
	for _, i := range f.Imports {
		p := strings.Trim(i.Path.Value, `"`)
		imp[p[strings.LastIndex(p, "/")+1:]] = true
	}
	basic := map[string]bool{"int": true, "string": true, "float64": true, "bool": true, "error": true, "any": true, "byte": true, "rune": true}
	builtin := map[string]bool{"len": true, "append": true, "make": true, "delete": true, "cap": true, "copy": true, "close": true, "panic": true, "new": true, "min": true, "max": true}
	ast.Inspect(f, func(n ast.Node) bool {
		switch x := n.(type) {
		case *ast.SelectorExpr:
			if id, ok := x.X.(*ast.Ident); ok && imp[id.Name] {
				add(id.Name + "." + x.Sel.Name)
			} else if x.Sel.Name == "Errorf" {
				add("t.Errorf")
			} else {
				add("field")
			}
		case *ast.CallExpr:
			switch fn := x.Fun.(type) {
			case *ast.Ident:
				if builtin[fn.Name] {
					add(fn.Name)
				} else if basic[fn.Name] {
					add("conv:" + fn.Name)
				}
			case *ast.SelectorExpr:
				id, ok := fn.X.(*ast.Ident)
				if !(ok && imp[id.Name]) && fn.Sel.Name != "Errorf" {
					add("call:method")
				}
				if fn.Sel.Name == "Printf" || fn.Sel.Name == "Sprintf" || fn.Sel.Name == "Errorf" {
					for _, a := range x.Args {
						if l, ok := a.(*ast.BasicLit); ok && l.Kind == token.STRING {
							for _, v := range verb.FindAllString(l.Value, -1) {
								add("verb:" + v)
							}
							if strings.Contains(l.Value, `\n`) {
								add(`esc:\n`)
							}
							break
						}
					}
				}
			}
			if x.Ellipsis.IsValid() {
				add("spread...")
			}
		case *ast.BasicLit:
			switch x.Kind {
			case token.INT:
				add("lit:int")
			case token.FLOAT:
				add("lit:float")
			case token.CHAR:
				add("lit:char")
			case token.STRING:
				add("lit:string")
			}
		case *ast.Ident:
			switch x.Name {
			case "true", "false":
				add("bool-value")
			case "nil":
				add("nil")
			case "_":
				add("_")
			}
		case *ast.AssignStmt:
			switch x.Tok {
			case token.DEFINE, token.ASSIGN:
				add(x.Tok.String())
				if len(x.Lhs) == 2 && len(x.Rhs) == 1 {
					if _, ok := x.Rhs[0].(*ast.IndexExpr); ok {
						add(",ok")
					} else {
						add(":=2")
					}
				} else if len(x.Lhs) > 1 {
					add("a,b=b,a")
				}
			default:
				add(x.Tok.String())
			}
		case *ast.IncDecStmt:
			add(x.Tok.String())
		case *ast.BinaryExpr:
			add("op:" + x.Op.String())
		case *ast.UnaryExpr:
			if x.Op == token.AND {
				add("&")
			} else if x.Op == token.ARROW {
				add("<-recv")
			} else {
				add("op:" + x.Op.String())
			}
		case *ast.StarExpr:
			add("*")
		case *ast.IfStmt:
			add("if")
			if x.Else != nil {
				add("else")
			}
			if x.Init != nil {
				add("if:init")
			}
		case *ast.ForStmt:
			if x.Init != nil || x.Post != nil {
				add("for:3")
			} else if x.Cond != nil {
				add("for:1")
			} else {
				add("for:0")
			}
		case *ast.RangeStmt:
			add("range")
			if l, ok := x.X.(*ast.BasicLit); ok && l.Kind == token.INT {
				add("range:int")
			}
		case *ast.SwitchStmt:
			add("switch")
			if x.Tag == nil {
				add("switch:notag")
			}
		case *ast.TypeSwitchStmt:
			add("switch:type")
		case *ast.TypeAssertExpr:
			add("x.(T)")
		case *ast.SelectStmt:
			add("select")
		case *ast.SendStmt:
			add("send<-")
		case *ast.ChanType:
			add("type:chan")
		case *ast.GoStmt:
			add("go")
		case *ast.DeferStmt:
			add("defer")
		case *ast.ReturnStmt:
			add("return")
		case *ast.BranchStmt:
			add(x.Tok.String())
		case *ast.FuncLit:
			add("func:lit")
		case *ast.FuncDecl:
			if x.Recv != nil {
				add("method")
				if _, ok := x.Recv.List[0].Type.(*ast.StarExpr); ok {
					add("method:ptr")
				}
			} else if x.Name.Name != "main" {
				add("func")
			}
			if len(x.Type.Params.List) > 0 {
				add("func:params")
			}
			if x.Type.TypeParams != nil {
				add("generics")
			}
			if r := x.Type.Results; r != nil {
				if r.NumFields() > 1 {
					add("func:results")
				} else {
					add("func:result")
				}
				if len(r.List[0].Names) > 0 {
					add("named-results")
				}
			}
		case *ast.GenDecl:
			switch x.Tok {
			case token.VAR:
				add("var")
			case token.CONST:
				add("const")
			}
		case *ast.TypeSpec:
			switch x.Type.(type) {
			case *ast.StructType:
				add("struct")
			case *ast.InterfaceType:
				add("interface")
			default:
				add("type:named")
			}
			if x.TypeParams != nil {
				add("generics")
			}
		case *ast.Ellipsis:
			add("variadic")
		case *ast.CompositeLit:
			switch x.Type.(type) {
			case *ast.ArrayType:
				add("slice:lit")
			case *ast.MapType:
				add("map:lit")
			case nil:
			default:
				add("struct:lit")
			}
		case *ast.ArrayType:
			if x.Len == nil {
				add("type:slice")
			} else {
				add("type:array")
			}
		case *ast.MapType:
			add("type:map")
		case *ast.IndexExpr:
			add("index")
		case *ast.SliceExpr:
			add("slice-expr")
		case *ast.LabeledStmt:
			add("label")
		}
		return true
	})
	keys := []string{}
	for k := range out {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	return keys
}

func main() {
	all := map[string][]string{}
	for _, p := range os.Args[1:] {
		all[p] = features(p)
	}
	b, _ := json.Marshal(all)
	fmt.Println(string(b))
}
