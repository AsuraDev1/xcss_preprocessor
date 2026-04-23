// src/parser/ast.ts (Complete version)
import { Span } from '../lexer/token';

// ==================== Base Node ====================
export interface Node {
  type: string;
  span: Span;
}

// ==================== File Structure ====================
export interface File extends Node {
  type: 'File';
  kind: FileKind;
  importBlock?: ImportBlock;
  privateBlock?: Block;
  publicBlock?: Block;
  writeBlock?: WriteBlock;
}

export type FileKind = 'module' | 'generator';

// ==================== Import System ====================
export interface ImportBlock extends Node {
  type: 'ImportBlock';
  imports: Import[];
}

export type Import = 
  | { type: 'DirectImport'; name: string; path: string; namespace?: string; span: Span }
  | { type: 'AliasedImport'; original: string; alias: string; path: string; span: Span }
  | { type: 'DestructuredImport'; names: Array<{ name: string; alias?: string }>; path: string; span: Span }
  | { type: 'BuiltInImport'; module: BuiltInModule; span: Span };

export type BuiltInModule = 'Std' | 'Math' | 'List' | 'JSON' | 'Color' | 'Rule' | 'String' | 'Unit';

// ==================== Blocks ====================
export interface Block extends Node {
  type: 'Block';
  visibility: 'public' | 'private';
  statements: Statement[];
}

export interface WriteBlock extends Node {
  type: 'WriteBlock';
  statements: Statement[];
}

// ==================== Statements ====================
export type Statement = 
  | VariableDeclaration
  | FunctionDeclaration
  | MixinDeclaration
  | IfStatement
  | SwitchStatement
  | ForLoop
  | WhileLoop
  | ExpressionStatement
  | RuleStatement
  | IncludeStatement
  | ReturnStatement
  | ThrowStatement
  | BreakStatement
  | ConstDeclaration
  | Comment;

// ==================== Declarations ====================
export interface VariableDeclaration extends Node {
  type: 'VariableDeclaration';
  name: string;
  typeAnnotation?: TypeAnnotation;
  value: Expression;
  isConst: boolean;
}

export interface ConstDeclaration extends Node {
  type: 'ConstDeclaration';
  name: string;
  typeAnnotation?: TypeAnnotation;
  value: Expression;
}

export interface FunctionDeclaration extends Node {
  type: 'FunctionDeclaration';
  name: string;
  parameters: Parameter[];
  returnType?: TypeAnnotation;
  body: Statement[];
}

export interface MixinDeclaration extends Node {
  type: 'MixinDeclaration';
  name: string;
  parameters: Parameter[];
  body: Statement[];
}

export interface Parameter extends Node {
  type: 'Parameter';
  name: string;
  typeAnnotation?: TypeAnnotation;
  defaultValue?: Expression;
}

export interface TypeAnnotation extends Node {
  type: 'TypeAnnotation';
  name: string;
  generic?: TypeAnnotation;
}

// ==================== Expressions ====================
export type Expression = 
  | Literal
  | Variable
  | BinaryExpression
  | AssignmentExpression
  | UnaryExpression
  | CallExpression
  | MemberExpression
  | TernaryExpression
  | ListExpression
  | ObjectExpression
  | CurrentScopeExpression
  | FunctionExpression
  | ArrowFunctionExpression;

export interface Literal extends Node {
  type: 'Literal';
  valueType: 'number' | 'string' | 'boolean' | 'color' | 'null';
  value: any;
  unit?: string;
}

export interface Variable extends Node {
  type: 'Variable';
  name: string;
}

export interface BinaryExpression extends Node {
  type: 'BinaryExpression';
  operator: BinaryOperator;
  left: Expression;
  right: Expression;
}

export type BinaryOperator = 
  | '=' | '+' | '-' | '*' | '/' | '%'
  | '==' | '!=' | '<' | '>' | '<=' | '>='
  | '&&' | '||'
  | '??';  // nullish coalescing

export type AssignmentOperator = '=' | '+=' | '-=' | '*=' | '/=' | '%=';

export interface AssignmentExpression extends Node {
  type: 'AssignmentExpression';
  operator: AssignmentOperator;
  left: Expression;
  right: Expression;
}

export interface UnaryExpression extends Node {
  type: 'UnaryExpression';
  operator: '!' | '-' | '+' | 'typeof' | 'void' | 'delete';
  operand: Expression;
}

export interface CallExpression extends Node {
  type: 'CallExpression';
  callee: Expression;
  arguments: Expression[];
}

export interface MemberExpression extends Node {
  type: 'MemberExpression';
  object: Expression;
  property: Expression | string;
  computed: boolean;
}

export interface TernaryExpression extends Node {
  type: 'TernaryExpression';
  condition: Expression;
  then: Expression;
  else: Expression;
}

export interface ListExpression extends Node {
  type: 'ListExpression';
  elements: Expression[];
}

export interface ObjectExpression extends Node {
  type: 'ObjectExpression';
  properties: Array<{ key: string; value: Expression }>;
}

export interface CurrentScopeExpression extends Node {
  type: 'CurrentScopeExpression';
}

export interface FunctionExpression extends Node {
  type: 'FunctionExpression';
  parameters: Parameter[];
  body: Statement[];
}

export interface ArrowFunctionExpression extends Node {
  type: 'ArrowFunctionExpression';
  parameters: Parameter[];
  body: Expression | Statement[];
}

// ==================== Control Flow ====================
export interface IfStatement extends Node {
  type: 'IfStatement';
  condition: Expression;
  then: Statement[];
  elseIfs?: Array<{ condition: Expression; body: Statement[] }>;
  else?: Statement[];
}

export interface SwitchStatement extends Node {
  type: 'SwitchStatement';
  value: Expression;
  cases: Array<{ value: Expression; body: Statement[] }>;
  default?: Statement[];
}

export interface ForLoop extends Node {
  type: 'ForLoop';
  kind: 'range' | 'each';
  iterator: string;
  typeAnnotation?: TypeAnnotation;
  start?: Expression;      // for range loops
  end?: Expression;        // for range loops
  step?: Expression;       // for range loops (optional)
  iterable?: Expression;   // for each loops
  body: Statement[];
}

export interface WhileLoop extends Node {
  type: 'WhileLoop';
  condition: Expression;
  body: Statement[];
}

export interface BreakStatement extends Node {
  type: 'BreakStatement';
  label?: string;
}

// ==================== CSS Related ====================
export interface RuleStatement extends Node {
  type: 'RuleStatement';
  selector: string;
  properties: Property[];
  nested: RuleStatement[];
  pseudo?: string;  // for pseudo-elements/classes
  media?: string;   // for media queries
}

export interface Property extends Node {
  type: 'Property';
  name: string;
  value: Expression;
  important?: boolean;
}

export interface IncludeStatement extends Node {
  type: 'IncludeStatement';
  name: string;
  arguments: Expression[];
  content?: Statement[];  // for mixins with @content
}

// ==================== Other Statements ====================
export interface ExpressionStatement extends Node {
  type: 'ExpressionStatement';
  expression: Expression;
}

export interface ReturnStatement extends Node {
  type: 'ReturnStatement';
  value?: Expression;
}

export interface ThrowStatement extends Node {
  type: 'ThrowStatement';
  value: Expression;
}

export interface Comment extends Node {
  type: 'Comment';
  value: string;
  multiline: boolean;
}

// ==================== Type Guards ====================
export function isVariableDeclaration(stmt: Statement): stmt is VariableDeclaration {
  return stmt.type === 'VariableDeclaration';
}

export function isFunctionDeclaration(stmt: Statement): stmt is FunctionDeclaration {
  return stmt.type === 'FunctionDeclaration';
}

export function isMixinDeclaration(stmt: Statement): stmt is MixinDeclaration {
  return stmt.type === 'MixinDeclaration';
}

export function isIncludeStatement(stmt: Statement): stmt is IncludeStatement {
  return stmt.type === 'IncludeStatement';
}

export function isRuleStatement(stmt: Statement): stmt is RuleStatement {
  return stmt.type === 'RuleStatement';
}

export function isIfStatement(stmt: Statement): stmt is IfStatement {
  return stmt.type === 'IfStatement';
}

export function isForLoop(stmt: Statement): stmt is ForLoop {
  return stmt.type === 'ForLoop';
}

export function isWhileLoop(stmt: Statement): stmt is WhileLoop {
  return stmt.type === 'WhileLoop';
}

export function isReturnStatement(stmt: Statement): stmt is ReturnStatement {
  return stmt.type === 'ReturnStatement';
}

export function isThrowStatement(stmt: Statement): stmt is ThrowStatement {
  return stmt.type === 'ThrowStatement';
}

export function isBreakStatement(stmt: Statement): stmt is BreakStatement {
  return stmt.type === 'BreakStatement';
}

export function isExpressionStatement(stmt: Statement): stmt is ExpressionStatement {
  return stmt.type === 'ExpressionStatement';
}

export function isAssignmentExpression(expr: Expression): expr is AssignmentExpression{
  return expr.type === 'AssignmentExpression';
}

export function isBinaryExpression(expr: Expression): expr is BinaryExpression{
  return expr.type === 'BinaryExpression';
}

export function isMemberExpression(expr: Expression): expr is MemberExpression{
  return expr.type === 'MemberExpression';
}

// ==================== Helper Functions ====================
export function createSpan(start: number, end: number, line: number, column: number, file: string, source: any): Span {
  return { start, end, line, column, file, source };
}

export function mergeSpans(span1: Span, span2: Span): Span {
  return {
    start: Math.min(span1.start, span2.start),
    end: Math.max(span1.end, span2.end),
    line: span1.line,
    column: span1.column,
    file: span1.file,
    source: span1.source || span2.source
  };
}