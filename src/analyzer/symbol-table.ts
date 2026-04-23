import { Span } from '../lexer/token'
import { BinaryExpression, Statement, TypeAnnotation, Parameter } from '../parser/ast';

export interface Symbol {
  name: string;
  kind: 'variable' | 'function' | 'mixin' | 'module';
  type?: Type;
  isConst: boolean;
  definedAt: Span;
  value?: any;

  // Optional properties
  parameters?: Parameter[];
  body?: Statement[];
  returnType?: TypeAnnotation;
  acceptsContent?: boolean;
  scopeDepth?: number;
}

export interface Type {
  kind: 'int' | 'float' | 'string' | 'boolean' | 'color' | 'list' | 'json' | 'unit' | 'void' | 'any';
  elementType?: Type; // for lists
  properties?: Map<string, Type>; // for json
  unit?: string; // for units
}

export class SymbolTable {
  private scopes: Map<string, Symbol>[] = [new Map()];
  private currentDepth: number = 0;
  
  enterScope(): void {
    this.scopes.unshift(new Map());
    this.currentDepth++;
  }
  
  exitScope(): void {
    if(this.scopes.length > 1){
      this.scopes.shift();
      this.currentDepth--;
    }
  }
  
  define(name: string, symbol: Symbol): void {
    if (this.scopes[0].has(name)) {
      throw new Error(`Symbol '${name}' already defined in current scope`);
    }
    symbol.scopeDepth = this.currentDepth;
    this.scopes[0].set(name, symbol);
  }
  
  resolve(name: string): Symbol | undefined {
    for (let i = 0; i < this.scopes.length; i++) {
      const symbol = this.scopes[i].get(name);
      if (symbol) {
        console.log(`    Resolved ${name} at depth ${symbol.scopeDepth}`);
        return symbol;
      }
    }
    console.log(`    Could not resolve ${name}`);
    return undefined;
  }
  
  isDefinedInCurrentScope(name: string): boolean {
    return this.scopes[0].has(name);
  }
  
  getCurrentScopeSymbols(): Map<string, Symbol> {
    return new Map(this.scopes[0]);
  }
  
  getCurrentDepth(): number {
    return this.currentDepth;
  }
  
  getAllSymbols(): string[] {
    const symbols: string[] = [];
    for (const scope of this.scopes) {
      for (const [name] of scope) {
        symbols.push(name);
      }
    }
    return symbols;
  }
  
  dump(): void {
    console.log('\n--- Symbol Table ---');
    for (let i = 0; i < this.scopes.length; i++) {
      console.log(`Scope ${i} (depth ${this.scopes.length - i - 1}):`);
      for (const [name, symbol] of this.scopes[i]) {
        console.log(`  ${name}: ${symbol.kind} (type: ${symbol.type?.kind}, const: ${symbol.isConst})`);
      }
    }
    console.log('--------------------\n');
  }
}