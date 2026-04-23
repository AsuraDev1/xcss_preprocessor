export type TokenType = 
  // Keywords
  | 'IMPORT' | 'PUBLIC' | 'PRIVATE' | 'WRITE' | 'USE' | 'AS' | 'FROM' | 'NAMESPACE'
  | 'IF' | 'ELSE' | 'SWITCH' | 'CASE' | 'DEFAULT' | 'BREAK'
  | 'FOR' | 'WHILE' | 'IN' | 'RETURN' | 'THROW'
  | 'SELF' | 'DEFINE' | 'MIXIN' | 'CONST'
  
  // Identifiers and variables
  | 'VARIABLE' | 'IDENTIFIER'
  
  // CSS Selectors
  | 'HASH'        // # for id selectors
  | 'DOT'         // . for class selectors
  | 'AMPERSAND'   // & for parent selector
  | 'COLON'       // : for pseudo-classes
  | 'DOUBLE_COLON' // :: for pseudo-elements
  | 'GREATER'     // > for child selector
  | 'PLUS'        // + for adjacent sibling
  | 'TILDE'       // ~ for general sibling
  | 'STAR'        // * for universal selector
  | 'LEFT_BRACKET' // [ for attribute selector
  | 'RIGHT_BRACKET' // ] for attribute selector
  
  // Literals
  | 'NUMBER' | 'STRING' | 'COLOR' | 'BOOLEAN' | 'NULL'
  
  // Operators
  | 'PLUS' | 'MINUS' | 'MULTIPLY' | 'DIVIDE' | 'MODULO'
  | 'ASSIGN' | 'EQUALS' | 'NOT_EQUALS' | 'LESS' | 'GREATER' 
  | 'LESS_EQUALS' | 'GREATER_EQUALS' | 'AND' | 'OR' | 'NOT'
  | 'QUESTION' | 'COLON' | 'DOUBLE_COLON' | 'SEMICOLON' | 'COMMA' | 'DOT' | 'DOUBLE_DOT'
  
  // Braces and brackets
  | 'LEFT_BRACE' | 'RIGHT_BRACE' | 'LEFT_PAREN' | 'RIGHT_PAREN' 
  | 'LEFT_BRACKET' | 'RIGHT_BRACKET'
  
  // Special
  | 'AT_VARIABLE' | 'CURRENT_SCOPE' | 'MODULE_ANNOTATION'
  
  // Comments and whitespace
  | 'COMMENT' | 'WHITESPACE' | 'UNKNOWN';

export interface Token {
  type: TokenType;
  value: string;
  span: Span;
}

export interface Span {
  start: number;
  end: number;
  line: number;
  column: number;
  file: string;
  source?: any;
}