import { File, RuleStatement, IncludeStatement } from '../parser/ast';
import { SymbolTable } from '../analyzer/symbol-table';
import { ValueEvaluator } from './value-evaluator';

export class CssGenerator {
  private output: string[] = [];
  private indentLevel = 0;
  private evaluator = new ValueEvaluator();
  
  generate(ast: File, symbols: SymbolTable): string {
    this.output = [];
    
    if (ast.writeBlock) {
      this.generateBlock(ast.writeBlock.statements, symbols);
    }
    
    return this.output.join('');
  }
  
  private generateBlock(statements: any[], symbols: SymbolTable): void {
    for (const stmt of statements) {
      this.generateStatement(stmt, symbols);
    }
  }
  
  private generateStatement(stmt: any, symbols: SymbolTable): void {
    switch (stmt.type) {
      case 'RuleStatement':
        this.generateRule(stmt, symbols);
        break;
      case 'IncludeStatement':
        this.generateInclude(stmt, symbols);
        break;
      case 'ForLoop':
        this.generateForLoop(stmt, symbols);
        break;
      case 'VariableDeclaration':
        // Variables are handled during evaluation
        break;
      default:
        // Handle expressions that might generate CSS
        if (stmt.expression) {
          const value = this.evaluator.evaluate(stmt.expression, symbols);
          if (typeof value === 'string' && value.trim().startsWith('.')) {
            // Direct CSS string
            this.writeLine(value);
          }
        }
    }
  }
  
  private generateRule(rule: RuleStatement, symbols: SymbolTable): void {
    this.writeLine(`${rule.selector} {`);
    this.indentLevel++;
    
    // Generate properties
    for (const prop of rule.properties) {
      const value = this.evaluator.evaluate(prop.value, symbols);
      this.writeLine(`${prop.name}: ${this.valueToString(value)};`);
    }
    
    // Generate nested rules
    for (const nested of rule.nested) {
      this.generateRule(nested, symbols);
    }
    
    this.indentLevel--;
    this.writeLine('}');
  }

  private valueToString(value: any): string {
    if (value === null || value === undefined) {
      return '';
    }
    
    if (typeof value === 'string') {
      return value;
    }
    
    if (typeof value === 'object' && value !== null) {
      if ('value' in value && 'unit' in value) {
        return `${value.value}${value.unit}`;
      }
      
      if (value.type === 'calc' && typeof value.toString === 'function') {
        return value.toString();
      }
      
      if (value.toString && typeof value.toString === 'function') {
        const str = value.toString();
        if (str.startsWith('#') || str.startsWith('rgb') || str.startsWith('hsl')) {
          return str;
        }
      }
    }
    
    if (typeof value === 'number') {
      return String(value);
    }
    
    if (typeof value === 'boolean') {
      return value ? 'true' : 'false';
    }
    
    if (Array.isArray(value)) {
      return value.map(v => this.valueToString(v)).join(' ');
    }
    
    return String(value);
  }
  
  private generateInclude(stmt: IncludeStatement, symbols: SymbolTable): void {
    const mixin = symbols.resolve(stmt.name);
    if (!mixin || mixin.kind !== 'mixin') {
      throw new Error(`Mixin '${stmt.name}' not found`);
    }
    
    // Evaluate arguments
    const args = stmt.arguments.map(arg => 
      this.evaluator.evaluate(arg, symbols)
    );
    
    // Create new scope for mixin
    // ... implementation
  }
  
  private generateForLoop(loop: any, symbols: SymbolTable): void {
    const iterable = this.evaluator.evaluate(loop.iterable, symbols);
    
    if (Array.isArray(iterable)) {
      symbols.enterScope();
      
      for (let i = 0; i < iterable.length; i++) {
        // Define iterator variable
        symbols.define(loop.iterator, {
          name: loop.iterator,
          kind: 'variable',
          type: { kind: 'any' },
          isConst: false,
          value: iterable[i],
          definedAt: loop.span
        });
        
        // Generate loop body
        this.generateBlock(loop.body, symbols);
      }
      
      symbols.exitScope();
    }
  }
  
  private writeLine(text: string): void {
    this.output.push('  '.repeat(this.indentLevel) + text + '\n');
  }
}