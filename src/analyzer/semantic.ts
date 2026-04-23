import { File, Statement, Expression, Node } from '../parser/ast';
import { SymbolTable, Symbol, Type } from './symbol-table';
import { SemanticError } from '../utils/errors';
import { TypeChecker } from './type-checker';

export interface AnalysisResult {
  success: boolean;
  symbols: SymbolTable;
  errors: string[];
}

export class SemanticAnalyzer {
  private symbolTable: SymbolTable;
  private typeChecker: TypeChecker;
  private errors: SemanticError[] = [];
  private currentScope: string[] = [];
  private loopDepth: number = 0;
  private functionDepth: number = 0;

  constructor() {
    this.symbolTable = new SymbolTable();
    this.typeChecker = new TypeChecker();
  }

  /**
   * Analyze the AST and build symbol table
   */
  public analyze(ast: File): AnalysisResult {
    this.symbolTable = new SymbolTable();
    this.errors = [];
    this.currentScope = [];
    this.loopDepth = 0;
    this.functionDepth = 0;

    try {
      // Enter global scope
      this.symbolTable.enterScope();

      // Process imports first
      if (ast.importBlock) {
        this.analyzeImports(ast.importBlock);
      }

      // Process private block
      if (ast.privateBlock) {
        this.currentScope.push('private');
        this.symbolTable.enterScope();
        this.analyzeBlock(ast.privateBlock.statements, 'private');
        this.symbolTable.exitScope();
        this.currentScope.pop();
      }

      // Process public block
      if (ast.publicBlock) {
        this.currentScope.push('public');
        this.symbolTable.enterScope();
        this.analyzeBlock(ast.publicBlock.statements, 'public');
        this.symbolTable.exitScope();
        this.currentScope.pop();
      }

      // Process write block (if generator)
      if (ast.writeBlock) {
        this.currentScope.push('write');
        this.symbolTable.enterScope();
        this.analyzeBlock(ast.writeBlock.statements, 'write');
        this.symbolTable.exitScope();
        this.currentScope.pop();
      }

      // Exit global scope
      this.symbolTable.exitScope();
      this.symbolTable.dump();

    } catch (error) {
      if (error instanceof SemanticError) {
        this.errors.push(error);
      } else {
        this.errors.push(new SemanticError(`Unexpected error: ${error}`));
      }
    }

    return {
      success: this.errors.length === 0,
      symbols: this.symbolTable,
      errors: this.errors.map(e => e.message)
    };
  }

  /**
   * Analyze import block
   */
  private analyzeImports(importBlock: any): void {
    for (const imp of importBlock.imports) {
      switch (imp.type) {
        case 'BuiltInImport':
          this.analyzeBuiltInImport(imp);
          break;
        case 'DirectImport':
        case 'AliasedImport':
        case 'DestructuredImport':
          this.analyzeUserImport(imp);
          break;
      }
    }
  }

  /**
   * Analyze built-in module import
   */
  private analyzeBuiltInImport(imp: any): void {
    const moduleName = imp.module;
    
    // Define built-in module symbols
    const symbol: Symbol = {
      name: moduleName,
      kind: 'module',
      type: { kind: 'any' },
      isConst: true,
      definedAt: imp.span,
      value: null
    };

    try {
      this.symbolTable.define(moduleName, symbol);
    } catch (error) {
      this.errors.push(new SemanticError(
        `Module ${moduleName} already defined`,
        imp.span
      ));
    }
  }

  /**
   * Analyze user module import
   */
  private analyzeUserImport(imp: any): void {
    // In a real implementation, this would load and analyze the imported module
    // For now, we'll just define placeholder symbols
    
    if (imp.type === 'DirectImport') {
      const symbol: Symbol = {
        name: imp.namespace ? `${imp.namespace}.${imp.name}` : imp.name,
        kind: 'variable',
        type: { kind: 'any' },
        isConst: true,
        definedAt: imp.span,
        value: null
      };
      
      try {
        this.symbolTable.define(symbol.name, symbol);
      } catch (error) {
        this.errors.push(new SemanticError(
          `Import conflict: ${symbol.name} already defined`,
          imp.span
        ));
      }
    }
  }

  /**
   * Analyze a block of statements
   */
  private analyzeBlock(statements: Statement[], blockType: string): void {
  console.log(`  Analyzing ${blockType} block with ${statements.length} statements`);
  
  for (const stmt of statements) {
    console.log(`    Statement type: ${stmt.type}`);
    this.analyzeStatement(stmt, blockType);
  }
}

  /**
   * Analyze a single statement
   */
  private analyzeStatement(stmt: Statement, blockType: string): void {
    switch (stmt.type) {
      case 'VariableDeclaration':
        this.analyzeVariableDeclaration(stmt, blockType);
        break;
      case 'ConstDeclaration':
        this.analyzeConstDeclaration(stmt, blockType);
        break;
      case 'FunctionDeclaration':
        this.analyzeFunctionDeclaration(stmt, blockType);
        break;
      case 'MixinDeclaration':
        this.analyzeMixinDeclaration(stmt, blockType);
        break;
      case 'IfStatement':
        this.analyzeIfStatement(stmt, blockType);
        break;
      case 'SwitchStatement':
        this.analyzeSwitchStatement(stmt, blockType);
        break;
      case 'ForLoop':
        this.analyzeForLoop(stmt, blockType);
        break;
      case 'WhileLoop':
        this.analyzeWhileLoop(stmt, blockType);
        break;
      case 'IncludeStatement':
        this.analyzeIncludeStatement(stmt, blockType);
        break;
      case 'ReturnStatement':
        this.analyzeReturnStatement(stmt, blockType);
        break;
      case 'ThrowStatement':
        this.analyzeThrowStatement(stmt, blockType);
        break;
      case 'BreakStatement':
        this.analyzeBreakStatement(stmt, blockType);
        break;
      case 'ExpressionStatement':
        this.analyzeExpression(stmt.expression, blockType);
        break;
      case 'RuleStatement':
        this.analyzeRuleStatement(stmt, blockType);
        break;
    }
  }

  /**
   * Analyze variable declaration
   */
  private analyzeVariableDeclaration(stmt: any, blockType: string): void {
  console.log(`    Analyzing variable: ${stmt.name}`);
  
  // Check if variable already exists in current scope
  if (this.symbolTable.isDefinedInCurrentScope(stmt.name)) {
    this.errors.push(new SemanticError(
      `Variable ${stmt.name} already declared in this scope`,
      stmt.span
    ));
    return;
  }

  // Analyze the initializer expression
  let valueType: Type = { kind: 'any' };
  if (stmt.value) {
    valueType = this.analyzeExpression(stmt.value, blockType);
    console.log(`      Value type: ${valueType.kind}`);
  }

  // Check type annotation if present
  if (stmt.typeAnnotation) {
    const declaredType = this.parseTypeAnnotation(stmt.typeAnnotation);
    if (!this.typesCompatible(valueType, declaredType)) {
      this.errors.push(new SemanticError(
        `Type mismatch: cannot assign ${valueType.kind} to ${declaredType.kind}`,
        stmt.span
      ));
    }
  }

  // Define the variable
  const symbol: Symbol = {
    name: stmt.name,
    kind: 'variable',
    type: stmt.typeAnnotation ? this.parseTypeAnnotation(stmt.typeAnnotation) : valueType,
    isConst: false,
    definedAt: stmt.span,
    value: null
  };

  this.symbolTable.define(stmt.name, symbol);
  console.log(`      Variable ${stmt.name} defined in scope`);
}

  /**
   * Analyze const declaration
   */
  private analyzeConstDeclaration(stmt: any, blockType: string): void {
    if (this.symbolTable.isDefinedInCurrentScope(stmt.name)) {
      this.errors.push(new SemanticError(
        `Constant ${stmt.name} already declared in this scope`,
        stmt.span
      ));
      return;
    }

    // Const must have an initializer
    if (!stmt.value) {
      this.errors.push(new SemanticError(
        `Constant ${stmt.name} must be initialized`,
        stmt.span
      ));
      return;
    }

    const valueType = this.analyzeExpression(stmt.value, blockType);

    const symbol: Symbol = {
      name: stmt.name,
      kind: 'variable',
      type: stmt.typeAnnotation ? this.parseTypeAnnotation(stmt.typeAnnotation) : valueType,
      isConst: true,
      definedAt: stmt.span,
      value: null
    };

    this.symbolTable.define(stmt.name, symbol);
  }

  /**
   * Analyze function declaration
   */
  private analyzeFunctionDeclaration(stmt: any, blockType: string): void {
    if (this.symbolTable.isDefinedInCurrentScope(stmt.name)) {
      this.errors.push(new SemanticError(
        `Function ${stmt.name} already declared in this scope`,
        stmt.span
      ));
      return;
    }

    // Enter function scope
    this.symbolTable.enterScope();
    this.functionDepth++;
    this.currentScope.push(stmt.name);

    // Analyze parameters
    for (const param of stmt.parameters) {
      if (this.symbolTable.isDefinedInCurrentScope(param.name)) {
        this.errors.push(new SemanticError(
          `Duplicate parameter name: ${param.name}`,
          param.span
        ));
      }

      const paramSymbol: Symbol = {
        name: param.name,
        kind: 'variable',
        type: param.typeAnnotation ? this.parseTypeAnnotation(param.typeAnnotation) : { kind: 'any' },
        isConst: true,
        definedAt: param.span,
        value: null
      };

      this.symbolTable.define(param.name, paramSymbol);
    }

    // Analyze function body
    for (const bodyStmt of stmt.body) {
      this.analyzeStatement(bodyStmt, blockType);
    }

    // Exit function scope
    this.currentScope.pop();
    this.functionDepth--;
    this.symbolTable.exitScope();

    // Define the function
    const functionSymbol: Symbol = {
      name: stmt.name,
      kind: 'function',
      type: stmt.returnType ? this.parseTypeAnnotation(stmt.returnType) : { kind: 'void' },
      isConst: true,
      definedAt: stmt.span,
      value: null,
      parameters: stmt.parameters,
      body: stmt.body,
      returnType: stmt.returnType
    };

    this.symbolTable.define(stmt.name, functionSymbol);
  }

  /**
   * Analyze mixin declaration
   */
  private analyzeMixinDeclaration(stmt: any, blockType: string): void {
    if (this.symbolTable.isDefinedInCurrentScope(stmt.name)) {
      this.errors.push(new SemanticError(
        `Mixin ${stmt.name} already declared in this scope`,
        stmt.span
      ));
      return;
    }

    const mixinSymbol: Symbol = {
      name: stmt.name,
      kind: 'mixin',
      type: { kind: 'void' },
      isConst: true,
      definedAt: stmt.span,
      value: null,
      parameters: stmt.parameters,
      body: stmt.body,
      acceptsContent: stmt.body.some((s: any) => s.type === 'ContentPlaceholder')
    };

    this.symbolTable.define(stmt.name, mixinSymbol);
  }

  /**
   * Analyze if statement
   */
  private analyzeIfStatement(stmt: any, blockType: string): void {
    // Analyze condition
    const conditionType = this.analyzeExpression(stmt.condition, blockType);
    
    if (!this.isBooleanCompatible(conditionType)) {
      this.errors.push(new SemanticError(
        'If condition must evaluate to a boolean',
        stmt.condition.span
      ));
    }

    // Analyze then block
    this.symbolTable.enterScope();
    for (const thenStmt of stmt.then) {
      this.analyzeStatement(thenStmt, blockType);
    }
    this.symbolTable.exitScope();

    // Analyze else-if blocks
    if (stmt.elseIfs) {
      for (const elseIf of stmt.elseIfs) {
        const elseIfConditionType = this.analyzeExpression(elseIf.condition, blockType);
        
        if (!this.isBooleanCompatible(elseIfConditionType)) {
          this.errors.push(new SemanticError(
            'Else-if condition must evaluate to a boolean',
            elseIf.condition.span
          ));
        }

        this.symbolTable.enterScope();
        for (const elseIfStmt of elseIf.body) {
          this.analyzeStatement(elseIfStmt, blockType);
        }
        this.symbolTable.exitScope();
      }
    }

    // Analyze else block
    if (stmt.else) {
      this.symbolTable.enterScope();
      for (const elseStmt of stmt.else) {
        this.analyzeStatement(elseStmt, blockType);
      }
      this.symbolTable.exitScope();
    }
  }

  /**
   * Analyze switch statement
   */
  private analyzeSwitchStatement(stmt: any, blockType: string): void {
    const valueType = this.analyzeExpression(stmt.value, blockType);

    for (const caseClause of stmt.cases) {
      const caseValueType = this.analyzeExpression(caseClause.value, blockType);
      
      if (!this.typesCompatible(valueType, caseValueType)) {
        this.errors.push(new SemanticError(
          `Case value type mismatch: expected ${valueType.kind}, got ${caseValueType.kind}`,
          caseClause.value.span
        ));
      }

      this.symbolTable.enterScope();
      for (const caseStmt of caseClause.body) {
        this.analyzeStatement(caseStmt, blockType);
      }
      this.symbolTable.exitScope();
    }

    if (stmt.default) {
      this.symbolTable.enterScope();
      for (const defaultStmt of stmt.default) {
        this.analyzeStatement(defaultStmt, blockType);
      }
      this.symbolTable.exitScope();
    }
  }

  /**
   * Analyze for loop
   */
  private analyzeForLoop(stmt: any, blockType: string): void {
    this.symbolTable.enterScope();
    this.loopDepth++;

    if (stmt.kind === 'each') {
      // For-each loop
      const iterableType = this.analyzeExpression(stmt.iterable, blockType);
      
      if (iterableType.kind !== 'list' && iterableType.kind !== 'any') {
        this.errors.push(new SemanticError(
          'For-each loop requires an iterable (list)',
          stmt.iterable.span
        ));
      }

      // Define iterator variable
      const iteratorSymbol: Symbol = {
        name: stmt.iterator,
        kind: 'variable',
        type: { kind: 'any' },
        isConst: false,
        definedAt: stmt.span,
        value: null
      };

      try {
        this.symbolTable.define(stmt.iterator, iteratorSymbol);
      } catch (error) {
        this.errors.push(new SemanticError(
          `Duplicate iterator name: ${stmt.iterator}`,
          stmt.span
        ));
      }

    } else {
      // Range loop
      if (stmt.start) {
        this.analyzeExpression(stmt.start, blockType);
      }

      if (stmt.condition) {
        const conditionType = this.analyzeExpression(stmt.condition, blockType);
        if (!this.isBooleanCompatible(conditionType)) {
          this.errors.push(new SemanticError(
            'Loop condition must evaluate to a boolean',
            stmt.condition.span
          ));
        }
      }

      if (stmt.increment) {
        this.analyzeExpression(stmt.increment, blockType);
      }

      // Define iterator variable if it exists
      if (stmt.iterator) {
        const iteratorSymbol: Symbol = {
          name: stmt.iterator,
          kind: 'variable',
          type: stmt.typeAnnotation ? this.parseTypeAnnotation(stmt.typeAnnotation) : { kind: 'int' },
          isConst: false,
          definedAt: stmt.span,
          value: null
        };

        try {
          this.symbolTable.define(stmt.iterator, iteratorSymbol);
        } catch (error) {
          this.errors.push(new SemanticError(
            `Duplicate iterator name: ${stmt.iterator}`,
            stmt.span
          ));
        }
      }
    }

    // Analyze loop body
    for (const bodyStmt of stmt.body) {
      this.analyzeStatement(bodyStmt, blockType);
    }

    this.loopDepth--;
    this.symbolTable.exitScope();
  }

  /**
   * Analyze while loop
   */
  private analyzeWhileLoop(stmt: any, blockType: string): void {
    const conditionType = this.analyzeExpression(stmt.condition, blockType);
    
    if (!this.isBooleanCompatible(conditionType)) {
      this.errors.push(new SemanticError(
        'While condition must evaluate to a boolean',
        stmt.condition.span
      ));
    }

    this.symbolTable.enterScope();
    this.loopDepth++;

    for (const bodyStmt of stmt.body) {
      this.analyzeStatement(bodyStmt, blockType);
    }

    this.loopDepth--;
    this.symbolTable.exitScope();
  }

  /**
   * Analyze include statement (mixin usage)
   */
  private analyzeIncludeStatement(stmt: any, blockType: string): void {
    const mixin = this.symbolTable.resolve(stmt.name);
    
    if (!mixin) {
      this.errors.push(new SemanticError(
        `Undefined mixin: ${stmt.name}`,
        stmt.span
      ));
      return;
    }

    if (mixin.kind !== 'mixin') {
      this.errors.push(new SemanticError(
        `${stmt.name} is not a mixin`,
        stmt.span
      ));
      return;
    }

    // Check argument count
    const expectedParams = mixin.parameters?.length || 0;
    const actualArgs = stmt.arguments.length;

    if (actualArgs > expectedParams) {
      this.errors.push(new SemanticError(
        `Too many arguments for mixin ${stmt.name}: expected ${expectedParams}, got ${actualArgs}`,
        stmt.span
      ));
    }

    // Analyze each argument
    for (let i = 0; i < stmt.arguments.length; i++) {
      const arg = stmt.arguments[i];
      this.analyzeExpression(arg, blockType);
    }
  }

  /**
   * Analyze return statement
   */
  private analyzeReturnStatement(stmt: any, blockType: string): void {
    if (this.functionDepth === 0) {
      this.errors.push(new SemanticError(
        'Return statement outside function',
        stmt.span
      ));
    }

    if (stmt.value) {
      this.analyzeExpression(stmt.value, blockType);
    }
  }

  /**
   * Analyze throw statement
   */
  private analyzeThrowStatement(stmt: any, blockType: string): void {
    this.analyzeExpression(stmt.value, blockType);
  }

  /**
   * Analyze break statement
   */
  private analyzeBreakStatement(stmt: any, blockType: string): void {
    if (this.loopDepth === 0) {
      this.errors.push(new SemanticError(
        'Break statement outside loop',
        stmt.span
      ));
    }
  }

  /**
   * Analyze rule statement (CSS)
   */
  private analyzeRuleStatement(stmt: any, blockType: string): void {
    // Only allowed in write block
    if (blockType !== 'write') {
      this.errors.push(new SemanticError(
        'CSS rules can only be defined in write block',
        stmt.span
      ));
    }

    // Analyze properties
    for (const prop of stmt.properties) {
      this.analyzeExpression(prop.value, blockType);
    }

    // Analyze nested rules
    for (const nested of stmt.nested) {
      this.analyzeRuleStatement(nested, blockType);
    }
  }

  /**
   * Analyze an expression and return its type
   */
  private analyzeExpression(expr: Expression, blockType: string): Type {
    switch (expr.type) {
      case 'Literal':
        return this.analyzeLiteral(expr);
      case 'Variable':
        return this.analyzeVariableReference(expr);
      case 'BinaryExpression':
        return this.analyzeBinaryExpression(expr, blockType);
      case 'AssignmentExpression':
        return this.analyzeAssignmentExpression(expr, blockType);
      case 'UnaryExpression':
        return this.analyzeUnaryExpression(expr, blockType);
      case 'CallExpression':
        return this.analyzeCallExpression(expr, blockType);
      case 'MemberExpression':
        return this.analyzeMemberExpression(expr, blockType);
      case 'TernaryExpression':
        return this.analyzeTernaryExpression(expr, blockType);
      case 'ListExpression':
        return this.analyzeListExpression(expr, blockType);
      case 'ObjectExpression':
        return this.analyzeObjectExpression(expr, blockType);
      case 'CurrentScopeExpression':
        return this.analyzeCurrentScopeExpression(expr);
      default:
        return { kind: 'any' };
    }
  }

  /**
   * Analyze literal expression
   */
  private analyzeLiteral(expr: any): Type {
    switch (expr.valueType) {
      case 'number':
        return expr.unit ? { kind: 'unit', unit: expr.unit } : { kind: 'float' };
      case 'string':
        return { kind: 'string' };
      case 'boolean':
        return { kind: 'boolean' };
      case 'color':
        return { kind: 'color' };
      case 'null':
        return { kind: 'any' };
      default:
        return { kind: 'any' };
    }
  }

  /**
   * Analyze variable reference
   */
  private analyzeVariableReference(expr: any): Type {
    const symbol = this.symbolTable.resolve(expr.name);
    
    if (!symbol) {
      this.errors.push(new SemanticError(
        `Undefined variable: ${expr.name}`,
        expr.span
      ));
      return { kind: 'any' };
    }

    return symbol.type || { kind: 'any' };
  }

  /**
   * Analyze binary expression
   */
  private analyzeBinaryExpression(expr: any, blockType: string): Type {
    const leftType = this.analyzeExpression(expr.left, blockType);
    const rightType = this.analyzeExpression(expr.right, blockType);

    // Check operator compatibility
    switch (expr.operator) {
      case '+':
      case '-':
      case '*':
      case '/':
      case '%':
        if (this.isNumeric(leftType) && this.isNumeric(rightType)) {
          return this.coalesceTypes(leftType, rightType);
        }
        this.errors.push(new SemanticError(
          `Operator ${expr.operator} requires numeric operands`,
          expr.span
        ));
        return { kind: 'any' };

      case '==':
      case '!=':
      case '<':
      case '>':
      case '<=':
      case '>=':
        return { kind: 'boolean' };

      case '&&':
      case '||':
        if (this.isBooleanCompatible(leftType) && this.isBooleanCompatible(rightType)) {
          return { kind: 'boolean' };
        }
        this.errors.push(new SemanticError(
          `Operator ${expr.operator} requires boolean operands`,
          expr.span
        ));
        return { kind: 'boolean' };

      default:
        return { kind: 'any' };
    }
  }

  /**
   * Analyze assignment expression
   */
  private analyzeAssignmentExpression(expr: any, blockType: string): Type {
    // Check if left side is assignable
    if (expr.left.type !== 'Variable' && expr.left.type !== 'MemberExpression') {
      this.errors.push(new SemanticError(
        'Invalid assignment target',
        expr.span
      ));
      return { kind: 'any' };
    }

    // Check if variable is const
    if (expr.left.type === 'Variable') {
      const symbol = this.symbolTable.resolve(expr.left.name);
      if (symbol && symbol.isConst) {
        this.errors.push(new SemanticError(
          `Cannot assign to constant variable: ${expr.left.name}`,
          expr.span
        ));
      }
    }

    const rightType = this.analyzeExpression(expr.right, blockType);
    return rightType;
  }

  /**
   * Analyze unary expression
   */
  private analyzeUnaryExpression(expr: any, blockType: string): Type {
    const operandType = this.analyzeExpression(expr.operand, blockType);

    switch (expr.operator) {
      case '!':
        return { kind: 'boolean' };
      case '-':
      case '+':
        if (this.isNumeric(operandType)) {
          return operandType;
        }
        this.errors.push(new SemanticError(
          `Unary operator ${expr.operator} requires numeric operand`,
          expr.span
        ));
        return { kind: 'any' };
      default:
        return { kind: 'any' };
    }
  }

  /**
   * Analyze call expression
   */
  private analyzeCallExpression(expr: any, blockType: string): Type {
    // This would need to check function signatures
    // For now, just analyze arguments
    for (const arg of expr.arguments) {
      this.analyzeExpression(arg, blockType);
    }

    return { kind: 'any' };
  }

  /**
   * Analyze member expression
   */
  private analyzeMemberExpression(expr: any, blockType: string): Type {
    const objectType = this.analyzeExpression(expr.object, blockType);
    
    if (expr.computed) {
      this.analyzeExpression(expr.property, blockType);
    }

    return { kind: 'any' };
  }

  /**
   * Analyze ternary expression
   */
  private analyzeTernaryExpression(expr: any, blockType: string): Type {
    const conditionType = this.analyzeExpression(expr.condition, blockType);
    
    if (!this.isBooleanCompatible(conditionType)) {
      this.errors.push(new SemanticError(
        'Ternary condition must evaluate to a boolean',
        expr.condition.span
      ));
    }

    const thenType = this.analyzeExpression(expr.then, blockType);
    const elseType = this.analyzeExpression(expr.else, blockType);

    return this.coalesceTypes(thenType, elseType);
  }

  /**
   * Analyze list expression
   */
  private analyzeListExpression(expr: any, blockType: string): Type {
    let elementType: Type | undefined;

    for (const element of expr.elements) {
      const elemType = this.analyzeExpression(element, blockType);
      
      if (!elementType) {
        elementType = elemType;
      } else if (!this.typesCompatible(elementType, elemType)) {
        elementType = { kind: 'any' };
      }
    }

    return {
      kind: 'list',
      elementType: elementType || { kind: 'any' }
    };
  }

  /**
   * Analyze object expression
   */
  private analyzeObjectExpression(expr: any, blockType: string): Type {
    const properties: Map<string, Type> = new Map();

    for (const prop of expr.properties) {
      const propType = this.analyzeExpression(prop.value, blockType);
      properties.set(prop.key, propType);
    }

    return {
      kind: 'json',
      properties
    };
  }

  /**
   * Analyze current scope expression ($$)
   */
  private analyzeCurrentScopeExpression(expr: any): Type {
    if (this.loopDepth === 0 && this.functionDepth === 0) {
      this.errors.push(new SemanticError(
        '$$ operator can only be used inside loops or functions',
        expr.span
      ));
    }
    return { kind: 'any' };
  }

  // ==================== Helper Methods ====================

  /**
   * Parse type annotation string to Type object
   */
  private parseTypeAnnotation(annotation: any): Type {
    switch (annotation.name.toLowerCase()) {
      case 'int':
        return { kind: 'int' };
      case 'float':
        return { kind: 'float' };
      case 'string':
        return { kind: 'string' };
      case 'boolean':
        return { kind: 'boolean' };
      case 'color':
        return { kind: 'color' };
      case 'list':
        return {
          kind: 'list',
          elementType: annotation.generic ? this.parseTypeAnnotation(annotation.generic) : { kind: 'any' }
        };
      case 'json':
        return { kind: 'json' };
      case 'void':
        return { kind: 'void' };
      default:
        return { kind: 'any' };
    }
  }

  /**
   * Check if type is numeric
   */
  private isNumeric(type: Type): boolean {
    return type.kind === 'int' || type.kind === 'float' || type.kind === 'unit';
  }

  /**
   * Check if type is boolean-compatible
   */
  private isBooleanCompatible(type: Type): boolean {
    return type.kind === 'boolean' || type.kind === 'any';
  }

  /**
   * Check if two types are compatible
   */
  private typesCompatible(type1: Type, type2: Type): boolean {
    if (type1.kind === 'any' || type2.kind === 'any') return true;
    if (this.isNumeric(type1) && this.isNumeric(type2)) return true;
    return type1.kind === type2.kind;
  }

  /**
   * Coalesce two types into the most specific compatible type
   */
  private coalesceTypes(type1: Type, type2: Type): Type {
    if (type1.kind === 'any') return type2;
    if (type2.kind === 'any') return type1;
    if (type1.kind === type2.kind) return type1;
    if (this.isNumeric(type1) && this.isNumeric(type2)) return { kind: 'float' };
    return { kind: 'any' };
  }
}