import { Span } from '../lexer/token';
export class XCssError extends Error {
  constructor(
    message: string,
    public span?: Span,
    public file?: string
  ) {
    super(message);
    this.name = 'XCssError';
  }
}

export class LexerError extends XCssError {
  constructor(message: string, span?: Span, file?: string) {
    super(message, span, file);
    this.name = 'LexerError';
  }
}

export class ParserError extends XCssError {
  constructor(message: string, span?: Span, file?: string) {
    super(message, span, file);
    this.name = 'ParserError';
  }
}

export class SemanticError extends XCssError {
  constructor(message: string, span?: Span, file?: string) {
    super(message, span, file);
    this.name = 'SemanticError';
  }
}

export class RuntimeError extends XCssError {
  constructor(message: string, span?: Span, file?: string) {
    super(message, span, file);
    this.name = 'RuntimeError';
  }
}

export class ErrorReporter {
  private errors: XCssError[] = [];
  
  add(error: XCssError): void {
    this.errors.push(error);
  }
  
  hasErrors(): boolean {
    return this.errors.length > 0;
  }
  
  format(): string {
    return this.errors.map(e => this.formatError(e)).join('\n');
  }
  
  private formatError(error: XCssError): string {
    let output = `${error.name}: ${error.message}`;
    
    if (error.span && error.file) {
      output += `\n  at ${error.file}:${error.span.line}:${error.span.column}`;
      
      // Add code snippet
      if (error.span.source) {
        const lines = error.span.source.split('\n');
        const line = lines[error.span.line - 1];
        if (line) {
          output += `\n  ${line}`;
          output += '\n  ' + ' '.repeat(error.span.column - 1) + '^';
        }
      }
    }
    
    return output;
  }
}