import { Expression, BinaryExpression, UnaryExpression, Literal, Variable, CallExpression, MemberExpression, TernaryExpression, ListExpression, ObjectExpression, CurrentScopeExpression } from '../parser/ast';
import { SymbolTable, Symbol, Type } from '../analyzer/symbol-table';
import { RuntimeError } from '../utils/errors';
import { MathModule } from '../modules/math';
import { ColorModule } from '../modules/color';
import { ListModule } from '../modules/list';
import { JSONModule } from '../modules/json';
import { StringModule } from '../modules/string';
import { RuleModule } from '../modules/rule';
import { StdModule } from '../modules/std';

export interface EvaluationContext {
  symbols: SymbolTable;
  currentScope: Map<string, any>;
  functionStack: any[];
  loopIteration?: number;
}

// Define module types
export interface Module {
  [key: string]: any
}

export class ValueEvaluator {
  private context: EvaluationContext = {
    symbols: new SymbolTable(),
    currentScope: new Map(),
    functionStack: []
  };

  // Built-in modules registry - properly typed
  private modules: Map<string, Module> = new Map();

  constructor() {
    // Initialize modules in constructor to avoid type issues
    this.modules.set('Math', MathModule as Module);
    this.modules.set('Color', ColorModule as Module);
    this.modules.set('List', ListModule as Module);
    this.modules.set('JSON', JSONModule as Module);
    this.modules.set('String', StringModule as Module);
    this.modules.set('Rule', RuleModule as Module);
    this.modules.set('Std', StdModule as Module);
  }

  evaluate(expr: Expression, symbols: SymbolTable, localScope?: Map<string, any>): any {
    this.context.symbols = symbols;
    this.context.currentScope = localScope || new Map();

    try {
      return this.evaluateExpression(expr);
    } catch (error: any) {
      if (error instanceof RuntimeError) {
        throw error;
      }
      throw new RuntimeError(
        `Evaluation error: ${error.message}`,
        (expr as any).span
      );
    }
  }

  private evaluateExpression(expr: Expression): any {
    switch (expr.type) {
      case 'Literal':
        return this.evaluateLiteral(expr as Literal);
      case 'Variable':
        return this.evaluateVariable(expr as Variable);
      case 'BinaryExpression':
        return this.evaluateBinary(expr as BinaryExpression);
      case 'AssignmentExpression':
        return this.evaluateAssignment(expr as any);
      case 'UnaryExpression':
        return this.evaluateUnary(expr as UnaryExpression);
      case 'CallExpression':
        return this.evaluateCall(expr as CallExpression);
      case 'MemberExpression':
        return this.evaluateMember(expr as MemberExpression);
      case 'TernaryExpression':
        return this.evaluateTernary(expr as TernaryExpression);
      case 'ListExpression':
        return this.evaluateList(expr as ListExpression);
      case 'ObjectExpression':
        return this.evaluateObject(expr as ObjectExpression);
      case 'CurrentScopeExpression':
        return this.evaluateCurrentScope(expr as CurrentScopeExpression);
      default:
        throw new RuntimeError(`Unknown expression type: ${(expr as any).type}`, (expr as any).span);
    }
  }

  private evaluateLiteral(expr: Literal): any {
    switch (expr.valueType) {
      case 'number':
        if (expr.unit) {
          return {
            value: expr.value,
            unit: expr.unit,
            toString: function() { return `${this.value}${this.unit}`; }
          };
        }
        return expr.value;
      case 'string':
        return expr.value;
      case 'boolean':
        return expr.value;
      case 'color':
        return expr.value;
      case 'null':
        return null;
      default:
        return expr.value;
    }
  }

  private evaluateVariable(expr: Variable): any {
    // Check local scope first
    if (this.context.currentScope.has(expr.name)) {
      return this.context.currentScope.get(expr.name);
    }

    // Then check symbol table
    const symbol = this.context.symbols.resolve(expr.name);
    if (!symbol) {
      throw new RuntimeError(`Undefined variable: ${expr.name}`, expr.span);
    }

    // If symbol has a value, return it
    if (symbol.value !== undefined) {
      return symbol.value;
    }

    // Otherwise, the variable is declared but not yet initialized
    throw new RuntimeError(`Variable ${expr.name} is not initialized`, expr.span);
  }

  private evaluateBinary(expr: BinaryExpression): any {
    const left = this.evaluateExpression(expr.left);
    const right = this.evaluateExpression(expr.right);

    // Handle unit conversions
    const leftVal = this.extractValue(left);
    const rightVal = this.extractValue(right);
    const leftUnit = this.extractUnit(left);
    const rightUnit = this.extractUnit(right);

    switch (expr.operator) {
      case '+':
        return this.handleAddition(leftVal, rightVal, leftUnit, rightUnit, expr);
      case '-':
        return this.handleSubtraction(leftVal, rightVal, leftUnit, rightUnit, expr);
      case '*':
        return this.handleMultiplication(leftVal, rightVal, leftUnit, rightUnit, expr);
      case '/':
        return this.handleDivision(leftVal, rightVal, leftUnit, rightUnit, expr);
      case '%':
        return leftVal % rightVal;
      case '==':
        return leftVal === rightVal;
      case '!=':
        return leftVal !== rightVal;
      case '<':
        return leftVal < rightVal;
      case '>':
        return leftVal > rightVal;
      case '<=':
        return leftVal <= rightVal;
      case '>=':
        return leftVal >= rightVal;
      case '&&':
        return leftVal && rightVal;
      case '||':
        return leftVal || rightVal;
      case '??':
        return leftVal ?? rightVal;
      default:
        throw new RuntimeError(`Unknown operator: ${expr.operator}`, expr.span);
    }
  }

  private evaluateAssignment(expr: any): any {
    // Validate left-hand side is assignable
    if (expr.left.type !== 'Variable' && expr.left.type !== 'MemberExpression') {
      throw new RuntimeError('Invalid assignment target', expr.span);
    }

    const rightValue = this.evaluateExpression(expr.right);

    // Handle different left side types
    if (expr.left.type === 'Variable') {
      const varName = expr.left.name;
      
      // Check if variable exists in current scope
      if (this.context.currentScope.has(varName)) {
        this.context.currentScope.set(varName, rightValue);
        return rightValue;
      }
      
      // Check if variable exists in symbol table
      const symbol = this.context.symbols.resolve(varName);
      if (symbol) {
        if (symbol.isConst) {
          throw new RuntimeError(`Cannot assign to constant variable: ${varName}`, expr.span);
        }
        symbol.value = rightValue;
        return rightValue;
      }
      
      // Create new variable in current scope
      this.context.currentScope.set(varName, rightValue);
      return rightValue;
    }
    
    if (expr.left.type === 'MemberExpression') {
      const member = expr.left as MemberExpression;
      const object = this.evaluateExpression(member.object);
      
      if (member.computed) {
        const property = this.evaluateExpression(member.property as Expression);
        object[property] = rightValue;
      } else {
        const property = member.property as string;
        object[property] = rightValue;
      }
      
      return rightValue;
    }
    
    return rightValue;
  }

  private handleAddition(left: number, right: number, leftUnit?: string, rightUnit?: string, expr?: BinaryExpression): any {
    if (leftUnit && rightUnit && leftUnit === rightUnit) {
      return this.createValue(left + right, leftUnit);
    }
    if (leftUnit && !rightUnit) {
      return this.createValue(left + right, leftUnit);
    }
    if (!leftUnit && rightUnit) {
      return this.createValue(left + right, rightUnit);
    }
    if (!leftUnit && !rightUnit) {
      return left + right;
    }
    if (leftUnit && rightUnit && leftUnit !== rightUnit) {
      return {
        type: 'calc',
        operator: '+',
        left: this.createValue(left, leftUnit),
        right: this.createValue(right, rightUnit),
        toString: function() { 
          return `calc(${this.left} + ${this.right})`; 
        }
      };
    }
    return left + right;
  }

  private handleSubtraction(left: number, right: number, leftUnit?: string, rightUnit?: string, expr?: BinaryExpression): any {
    if (leftUnit && rightUnit && leftUnit === rightUnit) {
      return this.createValue(left - right, leftUnit);
    }
    if (leftUnit && !rightUnit) {
      return this.createValue(left - right, leftUnit);
    }
    if (!leftUnit && rightUnit) {
      return this.createValue(left - right, rightUnit);
    }
    if (!leftUnit && !rightUnit) {
      return left - right;
    }
    if (leftUnit && rightUnit && leftUnit !== rightUnit) {
      return {
        type: 'calc',
        operator: '-',
        left: this.createValue(left, leftUnit),
        right: this.createValue(right, rightUnit),
        toString: function() { 
          return `calc(${this.left} - ${this.right})`; 
        }
      };
    }
    return left - right;
  }

  private handleMultiplication(left: number, right: number, leftUnit?: string, rightUnit?: string, expr?: BinaryExpression): any {
    if (leftUnit && rightUnit) {
      throw new RuntimeError(
        `Cannot multiply two values with units: ${leftUnit} * ${rightUnit}`,
        expr?.span
      );
    }
    if (leftUnit) {
      return this.createValue(left * right, leftUnit);
    }
    if (rightUnit) {
      return this.createValue(left * right, rightUnit);
    }
    return left * right;
  }

  private handleDivision(left: number, right: number, leftUnit?: string, rightUnit?: string, expr?: BinaryExpression): any {
    if (right === 0) {
      throw new RuntimeError('Division by zero', expr?.span);
    }
    
    if (leftUnit && rightUnit) {
      if (leftUnit === rightUnit) {
        return left / right;
      }
      return left / right;
    }
    if (leftUnit) {
      return this.createValue(left / right, leftUnit);
    }
    if (rightUnit) {
      throw new RuntimeError(
        `Cannot divide unitless value by value with unit: ${rightUnit}`,
        expr?.span
      );
    }
    return left / right;
  }

  private evaluateUnary(expr: UnaryExpression): any {
    const operand = this.evaluateExpression(expr.operand);
    const value = this.extractValue(operand);
    const unit = this.extractUnit(operand);

    switch (expr.operator) {
      case '!':
        return !value;
      case '-':
        if (unit) {
          return this.createValue(-value, unit);
        }
        return -value;
      case '+':
        if (unit) {
          return this.createValue(+value, unit);
        }
        return +value;
      default:
        throw new RuntimeError(`Unknown unary operator: ${expr.operator}`, expr.span);
    }
  }

  private evaluateCall(expr: CallExpression): any {
    if (expr.callee.type === 'Variable') {
      const funcName = (expr.callee as Variable).name;
      
      if (funcName.includes('.')) {
        return this.evaluateModuleFunction(funcName, expr);
      }
      
      const symbol = this.context.symbols.resolve(funcName);
      if (!symbol) {
        throw new RuntimeError(`Undefined function: ${funcName}`, expr.callee.span);
      }

      if (symbol.kind !== 'function') {
        throw new RuntimeError(`${funcName} is not a function`, expr.callee.span);
      }

      return this.callFunction(symbol, expr);
    }

    if (expr.callee.type === 'MemberExpression') {
      return this.evaluateMethodCall(expr.callee as MemberExpression, expr.arguments);
    }

    throw new RuntimeError('Invalid function call', expr.callee.span);
  }

  private evaluateModuleFunction(funcName: string, expr: CallExpression): any {
    const [moduleName, methodName] = funcName.split('.');
    
    const module = this.modules.get(moduleName);
    if (!module) {
      throw new RuntimeError(`Unknown module: ${moduleName}`, expr.callee.span);
    }

    const method = module[methodName];
    if (!method) {
      throw new RuntimeError(`Unknown method: ${methodName} in module ${moduleName}`, expr.callee.span);
    }

    const args = expr.arguments.map(arg => this.evaluateExpression(arg));
    
    try {
      const result = method(args);
      
      if (result && typeof result.then === 'function') {
        console.warn(`Warning: ${moduleName}.${methodName} is asynchronous and may not work as expected in compile-time evaluation`);
        return result;
      }
      
      return result;
    } catch (error) {
      throw new RuntimeError(
        `Error in ${moduleName}.${methodName}: ${error instanceof Error ? error.message : String(error)}`,
        expr.span
      );
    }
  }

  private evaluateMethodCall(expr: MemberExpression, args: Expression[]): any {
    const object = this.evaluateExpression(expr.object);
    
    let methodName: string;
    if (typeof expr.property === 'string') {
      methodName = expr.property;
    } else {
      methodName = this.evaluateExpression(expr.property);
    }

    if (!object || typeof object !== 'object') {
      throw new RuntimeError(`Cannot call method on non-object`, expr.span);
    }

    if (Array.isArray(object) && (ListModule as any)[methodName]) {
      const evaluatedArgs = args.map(arg => this.evaluateExpression(arg));
      return (ListModule as any)[methodName]([object, ...evaluatedArgs]);
    }

    if (typeof object === 'string' && (StringModule as any)[methodName]) {
      const evaluatedArgs = args.map(arg => this.evaluateExpression(arg));
      return (StringModule as any)[methodName]([object, ...evaluatedArgs]);
    }

    if (typeof object === 'object' && object !== null && !Array.isArray(object) && (JSONModule as any)[methodName]) {
      const evaluatedArgs = args.map(arg => this.evaluateExpression(arg));
      return (JSONModule as any)[methodName]([object, ...evaluatedArgs]);
    }

    if (object[methodName] && typeof object[methodName] === 'function') {
      const evaluatedArgs = args.map(arg => this.evaluateExpression(arg));
      return object[methodName].apply(object, evaluatedArgs);
    }

    throw new RuntimeError(`Method ${methodName} not found on object`, expr.span);
  }

  private callFunction(symbol: Symbol, expr: CallExpression): any {
    this.context.functionStack.push(symbol.name);
    
    try {
      const localScope = new Map();
      
      if (symbol.parameters) {
        for (let i = 0; i < symbol.parameters.length; i++) {
          const param = symbol.parameters[i];
          let value;
          
          if (i < expr.arguments.length) {
            value = this.evaluateExpression(expr.arguments[i]);
          } else if (param.defaultValue) {
            value = this.evaluateExpression(param.defaultValue);
          } else {
            throw new RuntimeError(
              `Missing argument for parameter: ${param.name}`,
              expr.span
            );
          }
          
          localScope.set(param.name, value);
        }
      }
      
      let result: any = undefined;
      if (symbol.body) {
        for (const stmt of symbol.body) {
          if (stmt.type === 'ReturnStatement') {
            if ((stmt as any).value) {
              result = this.evaluateExpression((stmt as any).value);
            }
            break;
          }
        }
      }
      
      return result;
    } finally {
      this.context.functionStack.pop();
    }
  }

  private evaluateMember(expr: MemberExpression): any {
    const object = this.evaluateExpression(expr.object);
    
    if (expr.computed) {
      const property = this.evaluateExpression(expr.property as Expression);
      
      if (Array.isArray(object) && typeof property === 'number') {
        if (property < 0 || property >= object.length) {
          throw new RuntimeError(`Index ${property} out of bounds`, expr.span);
        }
        return object[property];
      }
      
      if (typeof object === 'object' && object !== null) {
        return object[property];
      }
    } else {
      const property = expr.property as string;
      
      if (Array.isArray(object)) {
        if (property === 'length') {
          return object.length;
        }
        if ((ListModule as any)[property]) {
          return (...args: any[]) => (ListModule as any)[property]([object, ...args]);
        }
      }
      
      if (typeof object === 'string') {
        if (property === 'length') {
          return object.length;
        }
        if ((StringModule as any)[property]) {
          return (...args: any[]) => (StringModule as any)[property]([object, ...args]);
        }
      }
      
      if (typeof object === 'object' && object !== null) {
        if (property in object) {
          return object[property];
        }
        if ((JSONModule as any)[property]) {
          return (...args: any[]) => (JSONModule as any)[property]([object, ...args]);
        }
      }
      
      return object?.[property];
    }
  }

  private evaluateTernary(expr: TernaryExpression): any {
    const condition = this.evaluateExpression(expr.condition);
    
    if (this.isTruthy(condition)) {
      return this.evaluateExpression(expr.then);
    } else {
      return this.evaluateExpression(expr.else);
    }
  }

  private evaluateList(expr: ListExpression): any[] {
    return expr.elements.map(el => this.evaluateExpression(el));
  }

  private evaluateObject(expr: ObjectExpression): Record<string, any> {
    const obj: Record<string, any> = {};
    for (const prop of expr.properties) {
      obj[prop.key] = this.evaluateExpression(prop.value);
    }
    return obj;
  }

  private evaluateCurrentScope(expr: CurrentScopeExpression): any {
    if (this.context.loopIteration !== undefined) {
      const iterator = this.context.currentScope.get('$$iterator');
      if (iterator !== undefined) {
        return iterator;
      }
    }
    
    if (this.context.functionStack.length > 0) {
      throw new RuntimeError('$$ operator used in invalid context', expr.span);
    }
    
    throw new RuntimeError('$$ operator used outside of loop or function', expr.span);
  }

  private extractValue(val: any): number {
    if (val === null || val === undefined) {
      return 0;
    }
    if (typeof val === 'object' && val !== null) {
      if ('value' in val) {
        return val.value;
      }
    }
    if (typeof val === 'number') {
      return val;
    }
    if (typeof val === 'boolean') {
      return val ? 1 : 0;
    }
    return parseFloat(val) || 0;
  }

  private extractUnit(val: any): string | undefined {
    if (val && typeof val === 'object' && 'unit' in val) {
      return val.unit;
    }
    return undefined;
  }

  private createValue(value: number, unit: string): any {
    return {
      value,
      unit,
      toString: function() { return `${this.value}${this.unit}`; }
    };
  }

  private isTruthy(val: any): boolean {
    if (val === null || val === undefined) {
      return false;
    }
    if (typeof val === 'boolean') {
      return val;
    }
    if (typeof val === 'number') {
      return val !== 0;
    }
    if (typeof val === 'string') {
      return val.length > 0;
    }
    if (Array.isArray(val)) {
      return val.length > 0;
    }
    if (typeof val === 'object') {
      return Object.keys(val).length > 0;
    }
    return true;
  }

  public setLoopIteration(iteration: number, value: any): void {
    this.context.loopIteration = iteration;
    this.context.currentScope.set('$$iterator', value);
  }

  public clearLoopContext(): void {
    this.context.loopIteration = undefined;
    this.context.currentScope.delete('$$iterator');
  }

  public pushFunctionContext(): void {
    // Already handled in callFunction
  }

  public popFunctionContext(): void {
    this.context.functionStack.pop();
  }
}