import { Token, TokenType, Span } from './token';

export class Lexer {
  private position = 0;
  private line = 1;
  private column = 1;
  private source: string = '';
  private filePath: string = '';

  private static readonly patterns: Map<TokenType, RegExp> = new Map([
  // Special annotations (must come first)
  ['MODULE_ANNOTATION', /^\/&__MODULE__&\//],
  
  // Comments (before division operator)
  ['COMMENT', /^\/\/[^\n]*|^\/\*[\s\S]*?\*\//],
  
  // Keywords
  ['IMPORT', /^import\b/],
  ['PUBLIC', /^public\b/],
  ['PRIVATE', /^private\b/],
  ['WRITE', /^write\b/],
  ['USE', /^use\b/],
  ['AS', /^as\b/],
  ['FROM', /^from\b/],
  ['NAMESPACE', /^namespace\b/],
  ['IF', /^if\b/],
  ['ELSE', /^else\b/],
  ['SWITCH', /^switch\b/],
  ['CASE', /^case\b/],
  ['DEFAULT', /^default\b/],
  ['BREAK', /^break\b/],
  ['FOR', /^for\b/],
  ['WHILE', /^while\b/],
  ['IN', /^in\b/],
  ['RETURN', /^return\b/],
  ['THROW', /^throw\b/],
  ['SELF', /^self\b/],
  ['DEFINE', /^define\b/],
  ['MIXIN', /^mixin\b/],
  ['CONST', /^const\b/],

  //Color before hash
  ['COLOR', /^#[0-9a-fA-F]{3,8}\b/],
  
  // CSS Selectors (before identifiers)
  ['HASH', /^#[a-zA-Z_][a-zA-Z0-9_-]*/],
  ['DOT', /^\.[a-zA-Z_][a-zA-Z0-9_-]*/],
  ['AMPERSAND', /^&/],
  ['COLON', /^:(?!:)/],
  ['DOUBLE_COLON', /^::/],
  ['GREATER', /^>/],
  ['PLUS', /^\+/],
  ['TILDE', /^~/],
  ['STAR', /^\*/],
  ['LEFT_BRACKET', /^\[/],
  ['RIGHT_BRACKET', /^\]/],
  
  // Variables
  ['VARIABLE', /^\$[a-zA-Z_][a-zA-Z0-9_-]*/],
  ['CURRENT_SCOPE', /^\$\$/],
  
  // Identifiers
  ['IDENTIFIER', /^[a-zA-Z_][a-zA-Z0-9_-]*/],
  
  // Literals
  ['NUMBER', /^-?\d+(\.\d+)?(px|em|rem|%|vh|vw|deg|rad|ms|s)?\b/],
  ['STRING', /^"[^"]*"|^'[^']*'/],
  ['BOOLEAN', /^true\b|^false\b/],
  ['NULL', /^null\b/],
  
  // Operators (division after comments and module annotation)
  ['DIVIDE', /^\//],
  ['MULTIPLY', /^\*/],
  ['MODULO', /^%/],
  ['ASSIGN', /^=/],
  ['EQUALS', /^==/],
  ['NOT_EQUALS', /^!=/],
  ['LESS', /^</],
  ['LESS_EQUALS', /^<=/],
  ['GREATER_EQUALS', /^>=/],
  ['AND', /^&&/],
  ['OR', /^\|\|/],
  ['NOT', /^!/],
  ['QUESTION', /^\?/],
  ['COLON', /^:/],
  ['DOUBLE_COLON', /^::/],
  ['SEMICOLON', /^;/],
  ['COMMA', /^,/],
  ['DOT', /^\./],
  ['DOUBLE_DOT', /^\.\./],
  ['MINUS', /^-/],
  
  // Braces and brackets
  ['LEFT_BRACE', /^\{/],
  ['RIGHT_BRACE', /^\}/],
  ['LEFT_PAREN', /^\(/],
  ['RIGHT_PAREN', /^\)/],
  ['LEFT_BRACKET', /^\[/],
  ['RIGHT_BRACKET', /^\]/],
  
  // Whitespace (at the end)
  ['WHITESPACE', /^[ \t\n\r]+/]
]);

  tokenize(source: string, filePath: string): Token[] {
    this.source = source;
    this.filePath = filePath;
    this.position = 0;
    this.line = 1;
    this.column = 1;
    
    const tokens: Token[] = [];
    
    while (this.position < source.length) {
      const token = this.nextToken();
      if (token && token.type !== 'WHITESPACE' && token.type !== 'COMMENT') {
        tokens.push(token);
      }
    }
    
    return tokens;
  }

  private nextToken(): Token | null {
    const remaining = this.source.slice(this.position);

    const whitespaceMatch = remaining.match(/^[ \t\n\r]+/);
    if (whitespaceMatch) {
      const whitespace = whitespaceMatch[0];
      this.position += whitespace.length;
      this.column += whitespace.length;
      return this.nextToken(); // Skip whitespace and continue
    }
    
    for (const [type, pattern] of Lexer.patterns) {
      const match = remaining.match(pattern);
      if (match) {
        const value = match[0];
        const token: Token = {
          type: type as TokenType,
          value,
          span: {
            start: this.position,
            end: this.position + value.length,
            line: this.line,
            column: this.column,
            file: this.filePath,
            source: this.source
          }
        };
        
        // Update position tracking
        this.position += value.length;
        
        // Update line/column for next token
        const lines = value.split('\n');
        if (lines.length > 1) {
          this.line += lines.length - 1;
          this.column = lines[lines.length - 1].length + 1;
        } else {
          this.column += value.length;
        }
        
        return token;
      }
    }
    
    // Unknown token
    const unknown: Token = {
      type: 'UNKNOWN',
      value: remaining[0],
      span: {
        start: this.position,
        end: this.position + 1,
        line: this.line,
        column: this.column,
        file: this.filePath
      }
    };
    
    this.position++;
    this.column++;
    
    return unknown;
  }
}