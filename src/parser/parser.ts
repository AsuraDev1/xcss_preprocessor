import { Token, TokenType, Span } from '../lexer/token';
import * as AST from './ast';
import { ParserError } from '../utils/errors';

export class Parser {
  private tokens: Token[] = [];
  private current = 0;
  private filePath: string = '';
  public errors: string[] = [];
  private debug: boolean = true;

  setDebug(enabled: boolean): void {
    this.debug = enabled;
  }

  // Add a debug log method
  private log(level: string, message: string, token?: Token): void {
    if (this.debug) {
      const prefix = `[Parser ${level}]`;
      if (token) {
        console.log(`${prefix} ${message} - Token: ${token.type}="${token.value}" at ${token.span.line}:${token.span.column}`);
      } else {
        console.log(`${prefix} ${message}`);
      }
    }
  }

  parse(tokens: Token[], filePath: string): AST.File | null {
  this.tokens = tokens;
  this.filePath = filePath;
  this.current = 0;
  this.errors = [];

  this.log('INFO', `Starting parse of ${filePath}`);
  this.log('INFO', `Total tokens: ${tokens.length}`);
  
  if (tokens.length > 0) {
    this.log('INFO', `First token: ${tokens[0].type}="${tokens[0].value}" at line ${tokens[0].span.line}`);
    this.log('INFO', `Last token: ${tokens[tokens.length-1].type}="${tokens[tokens.length-1].value}"`);
  }

  try {
    // Check for module annotation
    this.log('STEP', 'Checking for module annotation');
    const kind = this.detectFileKind();
    this.log('INFO', `File kind: ${kind}`);
    
    // Parse import block (optional)
    let importBlock = undefined;
    this.log('STEP', `Current token before import check: ${this.peek().type}="${this.peek().value}"`);
    
    if (this.check('IMPORT')) {
      this.log('STEP', 'Found IMPORT token, consuming it...');
      this.advance(); // Consume the IMPORT token
      this.log('STEP', 'IMPORT token consumed, parsing import block...');
      importBlock = this.parseImportBlock();
      this.log('SUCCESS', 'Import block parsed successfully');
    } else {
      this.log('INFO', 'No IMPORT block found');
    }
    
    // Parse private block (optional)
    let privateBlock = undefined;
    if (this.check('PRIVATE')) {
      this.log('STEP', 'Found PRIVATE token, consuming it...');
      this.advance(); // Consume the PRIVATE token
      privateBlock = this.parseBlock('PRIVATE', 'private');
      this.log('SUCCESS', 'Private block parsed successfully');
    }
    
    // Parse public block (optional)
    let publicBlock = undefined;
    if (this.check('PUBLIC')) {
      this.log('STEP', 'Found PUBLIC token, consuming it...');
      this.advance(); // Consume the PUBLIC token
      publicBlock = this.parseBlock('PUBLIC', 'public');
      this.log('SUCCESS', 'Public block parsed successfully');
    }
    
    // Parse write block (required for generators)
    let writeBlock = undefined;
    this.log('STEP', `Checking for WRITE block, kind=${kind}, current token=${this.peek().type}`);
    
    if (kind === 'generator' || this.check('WRITE')) {
      if (this.check('WRITE')) {
        this.log('STEP', 'Found WRITE token, consuming it...');
        this.advance(); // Consume the WRITE token
      }
      writeBlock = this.parseWriteBlock();
      this.log('SUCCESS', 'Write block parsed successfully');
    }
    
    // Check if we consumed all tokens
    if (this.current < this.tokens.length) {
      this.log('WARN', `${this.tokens.length - this.current} tokens remaining, next token: ${this.peek().type}="${this.peek().value}" at line ${this.peek().span.line}`);
    }

    const file: AST.File = {
      type: 'File',
      kind,
      importBlock,
      privateBlock,
      publicBlock,
      writeBlock,
      span: this.tokens.length > 0 
        ? this.createSpanFromTokens(this.tokens[0], this.tokens[this.tokens.length - 1])
        : { start: 0, end: 0, line: 1, column: 1, file: filePath, source: '' }
    };

    this.log('SUCCESS', 'Parse completed successfully!');
    return file;
    
  } catch (error) {
    this.log('ERROR', `Parse failed: ${error}`);
    if (error instanceof ParserError) {
      this.errors.push(error.message);
    } else if (error instanceof Error) {
      this.errors.push(error.message);
    } else {
      this.errors.push(`Unexpected parser error: ${error}`);
    }
    return null;
  }
}

  /**
   * Detect if file is a module or generator
   */
  private detectFileKind(): AST.FileKind {
    if (this.check('MODULE_ANNOTATION')) {
      this.advance(); // consume the annotation
      return 'module';
    }
    return 'generator';
  }

  /**
   * Parse import block
   * import { ... }
   */
  private parseImportBlock(): AST.ImportBlock {
    const startToken = this.previous();
    this.log('STEP', 'Parsing import block');

    // Check if next token is LEFT_BRACE
    if (!this.check('LEFT_BRACE')) {
      this.log('ERROR', `Expected "{", got ${this.peek().type}`);
      throw this.error(this.peek(), 'Expected "{" after import');
    }

    this.consume('LEFT_BRACE', 'Expected "{" after import');

    const imports: AST.Import[] = [];

    while (!this.check('RIGHT_BRACE') && !this.isAtEnd()) {
      // Parse import statements until we hit the closing brace
      const importStmt = this.parseImportStatement();
      if (importStmt) {
        imports.push(importStmt);
      }

      // Handle comma between imports
      if (this.check('SEMICOLON')) {
        this.advance();
      }
    }

    this.consume('RIGHT_BRACE', 'Expected "}" after import block');

    const endToken = this.previous();

    return {
      type: 'ImportBlock',
      imports,
      span: this.createSpanFromTokens(startToken, endToken)
    };
  }

  /**
   * Parse a single import statement
   */
  private parseImportStatement(): AST.Import | null {
    // Check for built-in module import (use keyword)
    if (this.match('USE')) {
      return this.parseBuiltInImport();
    }

    // Check for destructured import: { a, b as c } from "..."
    if (this.check('LEFT_BRACE')) {
      return this.parseDestructuredImport();
    }

    // Check for direct import: $name from "..."
    if (this.check('VARIABLE')) {
      return this.parseDirectImport();
    }

    // Check for aliased import: $name as $alias from "..."
    // This is handled in parseDirectImport

    throw this.error(this.peek(), 'Expected import statement');
  }

  /**
   * Parse built-in module import: use Math;
   */
  private parseBuiltInImport(): AST.Import {
    const useToken = this.previous();

    const moduleToken = this.consume('IDENTIFIER', 'Expected module name after "use"');
    const moduleName = moduleToken.value as AST.BuiltInModule;

    // Validate module name
    const validModules = ['Std', 'Math', 'List', 'JSON', 'Color', 'Rule', 'String', 'Unit'];
    if (!validModules.includes(moduleName)) {
      throw this.error(moduleToken, `Invalid built-in module: ${moduleName}`);
    }

    this.consume('SEMICOLON', 'Expected ";" after module name');

    const endToken = this.previous();

    return {
      type: 'BuiltInImport',
      module: moduleName,
      span: this.createSpanFromTokens(useToken, endToken)
    };
  }

  /**
   * Parse destructured import: { a, b as c } from "..."
   */
  private parseDestructuredImport(): AST.Import {
    const startToken = this.advance(); // consume '{'

    const names: Array<{ name: string; alias?: string }> = [];

    while (!this.check('RIGHT_BRACE') && !this.isAtEnd()) {
      const nameToken = this.consume('IDENTIFIER', 'Expected identifier in destructured import');
      const name = nameToken.value;

      // Check for alias
      let alias: string | undefined;
      if (this.match('AS')) {
        const aliasToken = this.consume('IDENTIFIER', 'Expected alias name after "as"');
        alias = aliasToken.value;
      }

      names.push({ name, alias });

      // Handle comma between items
      if (this.check('COMMA')) {
        this.advance();
      }
    }

    this.consume('RIGHT_BRACE', 'Expected "}" after destructured imports');

    this.consume('FROM', 'Expected "from" after destructured imports');

    const pathToken = this.consume('STRING', 'Expected file path string');
    const path = this.stripQuotes(pathToken.value);

    this.consume('SEMICOLON', 'Expected ";" after import');

    const endToken = this.previous();

    return {
      type: 'DestructuredImport',
      names,
      path,
      span: this.createSpanFromTokens(startToken, endToken)
    };
  }

  /**
   * Parse direct import: $name from "..."
   */
  private parseDirectImport(): AST.Import {
    const nameToken = this.consume('VARIABLE', 'Expected variable name in import');
    const name = nameToken.value;

    let alias: string | undefined;
    let namespace: string | undefined;

    // Check for alias
    if (this.match('AS')) {
      const aliasToken = this.consume('VARIABLE', 'Expected variable name after "as"');
      alias = aliasToken.value;
    }

    this.consume('FROM', 'Expected "from" after import name');

    const pathToken = this.consume('STRING', 'Expected file path string');
    const path = this.stripQuotes(pathToken.value);

    // Check for namespace
    if (this.match('NAMESPACE')) {
      const namespaceToken = this.consume('IDENTIFIER', 'Expected namespace name');
      namespace = namespaceToken.value;
    }

    this.consume('SEMICOLON', 'Expected ";" after import');

    const endToken = this.previous();

    if (alias) {
      return {
        type: 'AliasedImport',
        original: name,
        alias,
        path,
        span: this.createSpanFromTokens(nameToken, endToken)
      };
    }

    return {
      type: 'DirectImport',
      name,
      path,
      namespace,
      span: this.createSpanFromTokens(nameToken, endToken)
    };
  }

  /**
   * Parse a block (private/public)
   */
  private parseBlock(keyword: TokenType, visibility: 'public' | 'private'): AST.Block {
  // The keyword token (PUBLIC/PRIVATE) is already consumed by match()
  const startToken = this.previous();
  this.log('STEP', `Parsing ${visibility} block, current token: ${this.peek().type}`);
  
  if (!this.check('LEFT_BRACE')) {
    this.log('ERROR', `Expected "{", got ${this.peek().type} at line ${this.peek().span.line}`);
    throw this.error(this.peek(), `Expected "{" after ${keyword}`);
  }
  
  this.consume('LEFT_BRACE', `Expected "{" after ${keyword}`);
  this.log('STEP', 'Found opening brace');
  
  const statements: AST.Statement[] = [];
  let statementCount = 0;
  
  while (!this.check('RIGHT_BRACE') && !this.isAtEnd()) {
    statementCount++;
    this.log('TRACE', `Parsing statement ${statementCount} in ${visibility} block`);
    
    try {
      const stmt = this.parseStatement();
      if (stmt) {
        statements.push(stmt);
        this.log('SUCCESS', `Statement ${statementCount} parsed: ${stmt.type}`);
      }
    } catch (error) {
      this.log('ERROR', `Failed to parse statement ${statementCount}: ${error}`);
      throw error;
    }
  }
  
  this.log('STEP', `Parsed ${statements.length} statements`);
  this.consume('RIGHT_BRACE', `Expected "}" after ${keyword} block`);
  
  const endToken = this.previous();
  
  return {
    type: 'Block',
    visibility,
    statements,
    span: this.createSpanFromTokens(startToken, endToken)
  };
}

  /**
   * Parse write block
   */
  private parseWriteBlock(): AST.WriteBlock {
    const startToken = this.match('WRITE') ? this.previous() : this.peek();

    // If we're not at a WRITE token, we might be in a generator without explicit write keyword
    // In that case, we treat everything as write block
    if (!this.check('WRITE') && !this.check('LEFT_BRACE')) {
      // No write block
      return {
        type: 'WriteBlock',
        statements: [],
        span: this.createSpanFromTokens(startToken, startToken)
      };
    }

    if (this.check('WRITE')) {
      this.advance(); // consume WRITE
    }

    this.consume('LEFT_BRACE', 'Expected "{" after write');

    const statements: AST.Statement[] = [];

    while (!this.check('RIGHT_BRACE') && !this.isAtEnd()) {
      const stmt = this.parseStatement();
      if (stmt) {
        statements.push(stmt);
      }
    }

    this.consume('RIGHT_BRACE', 'Expected "}" after write block');

    const endToken = this.previous();

    return {
      type: 'WriteBlock',
      statements,
      span: this.createSpanFromTokens(startToken, endToken)
    };
  }

  /**
   * Parse a statement
   */
  private parseStatement(): AST.Statement | null {
    const currentToken = this.peek();
    this.log('TRACE', `parseStatement - token: ${currentToken.type}="${currentToken.value}"`);

    // Check for variable declaration
    if (this.check('VARIABLE') && this.checkNext('COLON', 1)) {
      return this.parseVariableDeclaration();
    }

    // Check for variable assignment (without type annotation)
    if (this.check('VARIABLE') && this.checkNext('ASSIGN', 1)) {
      return this.parseVariableAssignment();
    }

    // Check for const declaration
    if (this.match('CONST')) {
      return this.parseConstDeclaration();
    }

    // Check for function declaration
    if (this.match('DEFINE')) {
      return this.parseFunctionOrMixinDeclaration();
    }

    // Check for if statement
    if (this.match('IF')) {
      return this.parseIfStatement();
    }

    // Check for switch statement
    if (this.match('SWITCH')) {
      return this.parseSwitchStatement();
    }

    // Check for for loop
    if (this.match('FOR')) {
      return this.parseForLoop();
    }

    // Check for while loop
    if (this.match('WHILE')) {
      return this.parseWhileLoop();
    }

    // Check for return statement
    if (this.match('RETURN')) {
      return this.parseReturnStatement();
    }

    // Check for throw statement
    if (this.match('THROW')) {
      return this.parseThrowStatement();
    }

    // Check for break statement
    if (this.match('BREAK')) {
      return this.parseBreakStatement();
    }

    // Check for include statement (mixin usage)
    if (this.check('VARIABLE') && this.checkNext('LEFT_PAREN', 1)) {
      return this.parseIncludeStatement();
    }

    // Check for rule statement (CSS selector)
    // IMPORTANT: This must come after checking for properties
    if (this.isSelectorStart()) {
      return this.parseRuleStatement();
    }

    // If we're in a write block and see an identifier that's not a CSS property,
    // it might be an expression that generates CSS
    if (this.check('IDENTIFIER') || this.check('NUMBER') || this.check('STRING')) {
      return this.parseExpressionStatement();
    }

    // Default to expression statement
    return this.parseExpressionStatement();
  }

  // src/parser/parser.ts

  private isSelectorStart(): boolean {
    if (this.isAtEnd()) return false;

    const token = this.peek();
    const type = token.type;

    // A CSS selector cannot start with an identifier that is immediately followed by a colon
    if (type === 'IDENTIFIER' && this.checkNext('COLON', 1)) {
      return false;
    }

    // CSS selectors can start with:
    // - Element selectors: div, span, body, etc.
    // - Class selectors: .class
    // - ID selectors: #id
    // - Universal selector: *
    // - Attribute selectors: [attr]
    // - Pseudo-classes: :hover, :active
    // - Pseudo-elements: ::before, ::after
    // - Parent selector: &
    // - Combinators: >, +, ~

    // Check for media query (@media)
    if (type === 'IDENTIFIER' && token.value === '@media') {
      return true;
    }

    return type === 'IDENTIFIER' ||     // element selector
      type === 'DOT' ||            // class selector
      type === 'HASH' ||           // id selector
      type === 'STAR' ||           // universal selector
      type === 'LEFT_BRACKET' ||   // attribute selector
      type === 'COLON' ||          // pseudo-class
      type === 'DOUBLE_COLON' ||   // pseudo-element
      type === 'AMPERSAND' ||      // parent selector
      type === 'GREATER' ||        // child combinator
      type === 'PLUS' ||           // adjacent sibling
      type === 'TILDE';            // general sibling
  }

  /**
   * Parse variable declaration: $name: type = value;
   */
  private parseVariableDeclaration(): AST.VariableDeclaration {
    console.log("    Parsing variable declaration");

    const nameToken = this.consume('VARIABLE', 'Expected variable name');
    const name = nameToken.value.substring(1);
    console.log(`    Variable name: ${name}`);

    let typeAnnotation: AST.TypeAnnotation | undefined;
    if (this.match('COLON')) {
      typeAnnotation = this.parseTypeAnnotation();
    }

    this.consume('ASSIGN', 'Expected "=" in variable declaration');

    const value = this.parseExpression();
    console.log(`    Variable value parsed`);

    this.consume('SEMICOLON', 'Expected ";" after variable declaration');

    const endToken = this.previous();

    return {
      type: 'VariableDeclaration',
      name,
      typeAnnotation,
      value,
      isConst: false,
      span: this.createSpanFromTokens(nameToken, endToken)
    };
  }

  /**
   * Parse const declaration: const $name = value;
   */
  private parseConstDeclaration(): AST.ConstDeclaration {
    const constToken = this.previous();

    const nameToken = this.consume('VARIABLE', 'Expected variable name after const');
    const name = nameToken.value.substring(1);

    let typeAnnotation: AST.TypeAnnotation | undefined;
    if (this.match('COLON')) {
      typeAnnotation = this.parseTypeAnnotation();
    }

    this.consume('ASSIGN', 'Expected "=" in const declaration');

    const value = this.parseExpression();

    this.consume('SEMICOLON', 'Expected ";" after const declaration');

    const endToken = this.previous();

    return {
      type: 'ConstDeclaration',
      name,
      typeAnnotation,
      value,
      span: this.createSpanFromTokens(constToken, endToken)
    };
  }

  /**
   * Parse function or mixin declaration
   */
  private parseFunctionOrMixinDeclaration(): AST.FunctionDeclaration | AST.MixinDeclaration {
    const defineToken = this.previous();

    // Check if it's a mixin
    let isMixin = false;
    if (this.match('MIXIN')) {
      isMixin = true;
    }

    const nameToken = this.consume('VARIABLE', 'Expected function/mixin name');
    const name = nameToken.value;

    // Parse parameters
    this.consume('LEFT_PAREN', 'Expected "(" after function/mixin name');
    const parameters = this.parseParameters();
    this.consume('RIGHT_PAREN', 'Expected ")" after parameters');

    // Parse return type for functions
    let returnType: AST.TypeAnnotation | undefined;
    if (!isMixin && this.match('COLON')) {
      returnType = this.parseTypeAnnotation();
    }

    // Parse body
    this.consume('LEFT_BRACE', 'Expected "{" before function/mixin body');

    const body: AST.Statement[] = [];
    while (!this.check('RIGHT_BRACE') && !this.isAtEnd()) {
      const stmt = this.parseStatement();
      if (stmt) {
        body.push(stmt);
      }
    }

    this.consume('RIGHT_BRACE', 'Expected "}" after function/mixin body');

    const endToken = this.previous();

    if (isMixin) {
      return {
        type: 'MixinDeclaration',
        name,
        parameters,
        body,
        span: this.createSpanFromTokens(defineToken, endToken)
      };
    }

    return {
      type: 'FunctionDeclaration',
      name,
      parameters,
      returnType,
      body,
      span: this.createSpanFromTokens(defineToken, endToken)
    };
  }

  /**
   * Parse function parameters
   */
  private parseParameters(): AST.Parameter[] {
    const parameters: AST.Parameter[] = [];

    if (this.check('RIGHT_PAREN')) {
      return parameters;
    }

    do {
      const param = this.parseParameter();
      parameters.push(param);
    } while (this.match('COMMA'));

    return parameters;
  }

  /**
   * Parse a single parameter
   */
  private parseParameter(): AST.Parameter {
    const nameToken = this.consume('VARIABLE', 'Expected parameter name');
    const name = nameToken.value.substring(1);

    let typeAnnotation: AST.TypeAnnotation | undefined;
    if (this.match('COLON')) {
      typeAnnotation = this.parseTypeAnnotation();
    }

    let defaultValue: AST.Expression | undefined;
    if (this.match('ASSIGN')) {
      defaultValue = this.parseExpression();
    }

    return {
      type: 'Parameter',
      name,
      typeAnnotation,
      defaultValue,
      span: this.createSpanFromTokens(nameToken, this.previous())
    };
  }

  /**
   * Parse type annotation
   */
  private parseTypeAnnotation(): AST.TypeAnnotation {
    const typeToken = this.consume('IDENTIFIER', 'Expected type name');
    const name = typeToken.value;

    let generic: AST.TypeAnnotation | undefined;
    if (this.match('LESS')) {
      generic = this.parseTypeAnnotation();
      this.consume('GREATER', 'Expected ">" after generic type');
    }

    return {
      type: 'TypeAnnotation',
      name,
      generic,
      span: this.createSpanFromTokens(typeToken, this.previous())
    };
  }

  private createAssignment(left: AST.Expression, operator: AST.AssignmentOperator): AST.Expression {
    // Validate left-hand side is assignable
    if (left.type !== 'Variable' && left.type !== 'MemberExpression') {
      throw this.error(
        this.previous(),
        `Invalid assignment target. Expected variable or property, got ${left.type}`
      );
    }

    const right = this.parseAssignment(); // Parse right side recursively

    return {
      type: 'AssignmentExpression',
      operator,
      left,
      right,
      span: this.createSpanFromExprs(left, right) // Use the new helper that takes expressions
    };
  }

  /**
   * Parse if statement
   */
  private parseIfStatement(): AST.IfStatement {
    const ifToken = this.previous();

    this.consume('LEFT_PAREN', 'Expected "(" after if');
    const condition = this.parseExpression();
    this.consume('RIGHT_PAREN', 'Expected ")" after condition');

    this.consume('LEFT_BRACE', 'Expected "{" before if body');
    const then = this.parseBlockStatements();
    this.consume('RIGHT_BRACE', 'Expected "}" after if body');

    const elseIfs: Array<{ condition: AST.Expression; body: AST.Statement[] }> = [];

    while (this.match('ELSE') && this.check('IF')) {
      this.advance(); // consume IF

      this.consume('LEFT_PAREN', 'Expected "(" after else if');
      const elseIfCondition = this.parseExpression();
      this.consume('RIGHT_PAREN', 'Expected ")" after else if condition');

      this.consume('LEFT_BRACE', 'Expected "{" before else if body');
      const elseIfBody = this.parseBlockStatements();
      this.consume('RIGHT_BRACE', 'Expected "}" after else if body');

      elseIfs.push({
        condition: elseIfCondition,
        body: elseIfBody
      });
    }

    let elseBody: AST.Statement[] | undefined;
    if (this.match('ELSE')) {
      this.consume('LEFT_BRACE', 'Expected "{" before else body');
      elseBody = this.parseBlockStatements();
      this.consume('RIGHT_BRACE', 'Expected "}" after else body');
    }

    const endToken = this.previous();

    return {
      type: 'IfStatement',
      condition,
      then,
      elseIfs,
      else: elseBody,
      span: this.createSpanFromTokens(ifToken, endToken)
    };
  }

  /**
   * Parse switch statement
   */
  private parseSwitchStatement(): AST.SwitchStatement {
    const switchToken = this.previous();

    this.consume('LEFT_PAREN', 'Expected "(" after switch');
    const value = this.parseExpression();
    this.consume('RIGHT_PAREN', 'Expected ")" after switch value');

    this.consume('LEFT_BRACE', 'Expected "{" before switch body');

    const cases: Array<{ value: AST.Expression; body: AST.Statement[] }> = [];
    let defaultCase: AST.Statement[] | undefined;

    while (!this.check('RIGHT_BRACE') && !this.isAtEnd()) {
      if (this.match('CASE')) {
        const caseValue = this.parseExpression();
        this.consume('COLON', 'Expected ":" after case value');

        const caseBody: AST.Statement[] = [];
        while (!this.check('CASE') && !this.check('DEFAULT') && !this.check('RIGHT_BRACE') && !this.isAtEnd()) {
          const stmt = this.parseStatement();
          if (stmt) {
            caseBody.push(stmt);
          }
        }

        cases.push({
          value: caseValue,
          body: caseBody
        });
      } else if (this.match('DEFAULT')) {
        this.consume('COLON', 'Expected ":" after default');

        defaultCase = [];
        while (!this.check('RIGHT_BRACE') && !this.isAtEnd()) {
          const stmt = this.parseStatement();
          if (stmt) {
            defaultCase.push(stmt);
          }
        }
      } else {
        throw this.error(this.peek(), 'Expected case or default in switch statement');
      }
    }

    this.consume('RIGHT_BRACE', 'Expected "}" after switch body');

    const endToken = this.previous();

    return {
      type: 'SwitchStatement',
      value,
      cases,
      default: defaultCase,
      span: this.createSpanFromTokens(switchToken, endToken)
    };
  }


  /**
 * Parse for loop
 */
  private parseForLoop(): AST.ForLoop {
    const forToken = this.previous();

    this.consume('LEFT_PAREN', 'Expected "(" after for');

    // Check if it's a range loop or for-each loop
    if (this.check('VARIABLE') && this.checkNext('IN', 1)) {
      // for $item in $list (for-each loop)
      const iteratorToken = this.consume('VARIABLE', 'Expected iterator variable');
      const iterator = iteratorToken.value.substring(1);

      this.consume('IN', 'Expected "in" after iterator');

      const iterable = this.parseExpression();

      this.consume('RIGHT_PAREN', 'Expected ")" after iterable');

      this.consume('LEFT_BRACE', 'Expected "{" before loop body');
      const body = this.parseBlockStatements();
      this.consume('RIGHT_BRACE', 'Expected "}" after loop body');

      const endToken = this.previous();

      return {
        type: 'ForLoop',
        kind: 'each',
        iterator,
        iterable,
        body,
        span: this.createSpanFromTokens(forToken, endToken)
      };
    } else {
      let iterator: string = '';
      let typeAnnotation: AST.TypeAnnotation | undefined;
      let start: AST.Expression | undefined;

      // Parse initialization if present
      if (this.check('VARIABLE')) {
        const iteratorToken = this.consume('VARIABLE', 'Expected iterator variable');
        iterator = iteratorToken.value.substring(1);

        if (this.match('COLON')) {
          typeAnnotation = this.parseTypeAnnotation();
        }

        if (this.match('ASSIGN')) {
          start = this.parseExpression();
        }
      }

      this.consume('SEMICOLON', 'Expected ";" after initialization');

      // Parse condition
      let condition: AST.Expression;
      if (this.check('SEMICOLON')) {
        // No condition - treat as true
        condition = {
          type: 'Literal',
          valueType: 'boolean',
          value: true,
          span: this.createSpanFromToken(this.peek())
        };
      } else {
        condition = this.parseExpression();
      }

      this.consume('SEMICOLON', 'Expected ";" after condition');

      // Parse increment/update
      // We'll just consume tokens until the closing paren
      // In a more sophisticated parser, you might want to parse this properly
      while (!this.check('RIGHT_PAREN') && !this.isAtEnd()) {
        this.advance();
      }

      this.consume('RIGHT_PAREN', 'Expected ")" after for loop header');

      this.consume('LEFT_BRACE', 'Expected "{" before loop body');
      const body = this.parseBlockStatements();
      this.consume('RIGHT_BRACE', 'Expected "}" after loop body');

      const endToken = this.previous();

      // Validate that we have at least an iterator
      if (!iterator) {
        throw this.error(forToken, 'For loop must have an iterator variable');
      }

      return {
        type: 'ForLoop',
        kind: 'range',
        iterator,
        typeAnnotation,
        start,
        end: condition, // Using condition as the end condition
        body,
        span: this.createSpanFromTokens(forToken, endToken)
      };
    }
  }

  /**
   * Parse while loop
   */
  private parseWhileLoop(): AST.WhileLoop {
    const whileToken = this.previous();

    this.consume('LEFT_PAREN', 'Expected "(" after while');
    const condition = this.parseExpression();
    this.consume('RIGHT_PAREN', 'Expected ")" after condition');

    this.consume('LEFT_BRACE', 'Expected "{" before loop body');
    const body = this.parseBlockStatements();
    this.consume('RIGHT_BRACE', 'Expected "}" after loop body');

    const endToken = this.previous();

    return {
      type: 'WhileLoop',
      condition,
      body,
      span: this.createSpanFromTokens(whileToken, endToken)
    };
  }

  /**
   * Parse return statement
   */
  private parseReturnStatement(): AST.ReturnStatement {
    const returnToken = this.previous();

    let value: AST.Expression | undefined;
    if (!this.check('SEMICOLON')) {
      value = this.parseExpression();
    }

    this.consume('SEMICOLON', 'Expected ";" after return statement');

    const endToken = this.previous();

    return {
      type: 'ReturnStatement',
      value,
      span: this.createSpanFromTokens(returnToken, endToken)
    };
  }

  /**
   * Parse throw statement
   */
  private parseThrowStatement(): AST.ThrowStatement {
    const throwToken = this.previous();

    const value = this.parseExpression();

    this.consume('SEMICOLON', 'Expected ";" after throw statement');

    const endToken = this.previous();

    return {
      type: 'ThrowStatement',
      value,
      span: this.createSpanFromTokens(throwToken, endToken)
    };
  }

  /**
   * Parse break statement
   */
  private parseBreakStatement(): AST.BreakStatement {
    const breakToken = this.previous();

    let label: string | undefined;
    if (this.check('IDENTIFIER')) {
      const labelToken = this.advance();
      label = labelToken.value;
    }

    this.consume('SEMICOLON', 'Expected ";" after break statement');

    const endToken = this.previous();

    return {
      type: 'BreakStatement',
      label,
      span: this.createSpanFromTokens(breakToken, endToken)
    };
  }

  /**
   * Parse include statement (mixin usage)
   */
  private parseIncludeStatement(): AST.IncludeStatement {
    const nameToken = this.consume('VARIABLE', 'Expected mixin name');
    const name = nameToken.value.substring(1);

    this.consume('LEFT_PAREN', 'Expected "(" after mixin name');

    const args: AST.Expression[] = [];
    if (!this.check('RIGHT_PAREN')) {
      do {
        args.push(this.parseExpression());
      } while (this.match('COMMA'));
    }

    this.consume('RIGHT_PAREN', 'Expected ")" after arguments');

    // Check for content block (for mixins with @content)
    let content: AST.Statement[] | undefined;
    if (this.check('LEFT_BRACE')) {
      this.advance(); // consume '{'
      content = this.parseBlockStatements();
      this.consume('RIGHT_BRACE', 'Expected "}" after content block');
    } else {
      this.consume('SEMICOLON', 'Expected ";" after include statement');
    }

    const endToken = this.previous();

    return {
      type: 'IncludeStatement',
      name,
      arguments: args,
      content,
      span: this.createSpanFromTokens(nameToken, endToken)
    };
  }

  /**
 * Parse rule statement (CSS)
 */
  private parseRuleStatement(): AST.RuleStatement {
    const startToken = this.peek();

    // Parse selector
    let selector = '';
    while (!this.check('LEFT_BRACE') && !this.isAtEnd()) {
      const token = this.advance();
      selector += token.value;
    }

    selector = selector.trim();

    if (selector.length === 0) {
      throw this.error(startToken, 'Expected CSS selector');
    }

    this.consume('LEFT_BRACE', 'Expected "{" after selector');

    const properties: AST.Property[] = [];
    const nested: AST.RuleStatement[] = [];

    while (!this.check('RIGHT_BRACE') && !this.isAtEnd()) {
      // Check if this is a CSS property (identifier followed by colon)
      if (this.check('IDENTIFIER') && this.checkNext('COLON', 1)) {
        const prop = this.parseProperty();
        properties.push(prop);
      }
      // Check if this is a nested rule (selector followed by brace)
      else if (this.isSelectorStart()) {
        const rule = this.parseRuleStatement();
        nested.push(rule);
      }
      // Check if this is a variable declaration inside write block
      else if (this.check('VARIABLE')) {
        const stmt = this.parseStatement();
        if (stmt && stmt.type === 'VariableDeclaration') {
          // Variable declarations are allowed in write block but don't produce CSS
          // We'll store them in the evaluator's context
          continue;
        }
      }
      // Check if this is an include statement (mixin)
      else if (this.check('VARIABLE') && this.checkNext('LEFT_PAREN', 1)) {
        const stmt = this.parseIncludeStatement();
        // Include statements generate CSS rules
        // They need to be processed by the generator
        continue;
      }
      else {
        // Unknown token - skip it to avoid infinite loop
        console.warn(`Unexpected token in rule: ${this.peek().type} = "${this.peek().value}" at line ${this.peek().span.line}`);
        this.advance();
      }
    }

    this.consume('RIGHT_BRACE', 'Expected "}" after rule body');

    const endToken = this.previous();

    return {
      type: 'RuleStatement',
      selector,
      properties,
      nested,
      span: this.createSpanFromTokens(startToken, endToken)
    };
  }

  /**
   * Parse CSS property
   */
  private parseProperty(): AST.Property {
    const nameToken = this.consume('IDENTIFIER', 'Expected property name');
    const name = nameToken.value;
    this.log('TRACE', `Parsing property: ${name}`);

    this.consume('COLON', 'Expected ":" after property name');
    this.log('TRACE', `Found colon`);

    // Parse the value - collect tokens until semicolon or brace
    let valueTokens: Token[] = [];
    let valueExpr: AST.Expression;

    // Try to parse as expression first

    const savedPosition = this.current;
    try {
      valueExpr = this.parseExpression();
      this.log('TRACE', `Value parsed as expression, next token: ${this.peek().type}`);
    } catch (error) {
      // If expression parsing fails, collect raw tokens
      this.current = savedPosition;
      this.log('WARN', 'Expression parsing failed, collecting raw tokens');

      while (!this.check('SEMICOLON') && !this.check('RIGHT_BRACE') && !this.isAtEnd()) {
        valueTokens.push(this.advance());
      }

      const valueStr = valueTokens.map(t => t.value).join('');
      valueExpr = {
        type: 'Literal',
        valueType: 'string',
        value: valueStr,
        span: valueTokens.length > 0
          ? this.createSpanFromTokens(valueTokens[0], valueTokens[valueTokens.length - 1])
          : nameToken.span
      };
    }

    // Check for !important
    let important = false;
    if (this.match('NOT')) {
      if (this.match('IDENTIFIER') && this.previous().value === 'important') {
        important = true;
        this.log('TRACE', 'Found !important');
      }
    }

    // Consume semicolon
    if (!this.check('RIGHT_BRACE')) {
      this.consume('SEMICOLON', 'Expected ";" after property value');
    }
    this.log('TRACE', `Found semicolon`);

    const endToken = this.previous();

    return {
      type: 'Property',
      name,
      value: valueExpr,
      important,
      span: this.createSpanFromTokens(nameToken, endToken)
    };
  }

  /**
   * Parse expression statement
   */
  private parseExpressionStatement(): AST.ExpressionStatement {
    const expr = this.parseExpression();
    this.consume('SEMICOLON', 'Expected ";" after expression');

    return {
      type: 'ExpressionStatement',
      expression: expr,
      span: expr.span
    };
  }

  /**
 * Parse variable assignment/declaration: $name = value;
 */
private parseVariableAssignment(): AST.VariableDeclaration {
  const nameToken = this.consume('VARIABLE', 'Expected variable name');
  const name = nameToken.value.substring(1); // Remove $ prefix
  this.log('DEBUG', `Parsing variable assignment: ${name}`);
  
  // Consume the ASSIGN token
  this.consume('ASSIGN', 'Expected "=" in variable assignment');
  
  // Parse the value expression
  const value = this.parseExpression();
  
  // Consume semicolon
  this.consume('SEMICOLON', 'Expected ";" after variable assignment');
  
  const endToken = this.previous();
  
  return {
    type: 'VariableDeclaration',
    name,
    typeAnnotation: undefined,
    value,
    isConst: false,
    span: this.createSpanFromTokens(nameToken, endToken)
  };
}

  /**
   * Parse an expression
   */
  private parseExpression(): AST.Expression {
    return this.parseAssignment();
  }

  /**
   * Parse assignment (lowest precedence)
   */
  private parseAssignment(): AST.Expression {
    const expr = this.parseTernary();

    if (this.match('ASSIGN')) {
      const value = this.parseAssignment();
      // Convert to variable declaration or assignment
      if (expr.type === 'Variable') {
        return {
          type: 'BinaryExpression',
          operator: '=',
          left: expr,
          right: value,
          span: this.createSpanFromExprs(expr, value)
        };
      }
      throw this.error(this.previous(), 'Invalid assignment target');
    }

    return expr;
  }

  /**
   * Parse ternary expression
   */
  private parseTernary(): AST.Expression {
    const expr = this.parseLogicalOr();

    if (this.match('QUESTION')) {
      const thenExpr = this.parseExpression();
      this.consume('COLON', 'Expected ":" in ternary expression');
      const elseExpr = this.parseExpression();

      return {
        type: 'TernaryExpression',
        condition: expr,
        then: thenExpr,
        else: elseExpr,
        span: this.createSpanFromExprs(expr, elseExpr)
      };
    }

    return expr;
  }

  /**
   * Parse logical OR (||)
   */
  private parseLogicalOr(): AST.Expression {
    let expr = this.parseLogicalAnd();

    while (this.match('OR')) {
      const operator = '||';
      const right = this.parseLogicalAnd();
      expr = {
        type: 'BinaryExpression',
        operator,
        left: expr,
        right,
        span: this.createSpanFromExprs(expr, right)
      };
    }

    return expr;
  }

  /**
   * Parse logical AND (&&)
   */
  private parseLogicalAnd(): AST.Expression {
    let expr = this.parseEquality();

    while (this.match('AND')) {
      const operator = '&&';
      const right = this.parseEquality();
      expr = {
        type: 'BinaryExpression',
        operator,
        left: expr,
        right,
        span: this.createSpanFromExprs(expr, right)
      };
    }

    return expr;
  }

  /**
   * Parse equality (==, !=)
   */
  private parseEquality(): AST.Expression {
    let expr = this.parseComparison();

    while (this.match('EQUALS') || this.match('NOT_EQUALS')) {
      const operator = this.previous().type === 'EQUALS' ? '==' : '!=';
      const right = this.parseComparison();
      expr = {
        type: 'BinaryExpression',
        operator,
        left: expr,
        right,
        span: this.createSpanFromExprs(expr, right)
      };
    }

    return expr;
  }

  /**
   * Parse comparison (<, >, <=, >=)
   */
  private parseComparison(): AST.Expression {
    let expr = this.parseAddition();

    while (this.match('LESS') || this.match('GREATER') ||
      this.match('LESS_EQUALS') || this.match('GREATER_EQUALS')) {
      const token = this.previous();
      let operator: AST.BinaryOperator;

      switch (token.type) {
        case 'LESS': operator = '<'; break;
        case 'GREATER': operator = '>'; break;
        case 'LESS_EQUALS': operator = '<='; break;
        case 'GREATER_EQUALS': operator = '>='; break;
        default: throw this.error(token, 'Unexpected comparison operator');
      }

      const right = this.parseAddition();
      expr = {
        type: 'BinaryExpression',
        operator,
        left: expr,
        right,
        span: this.createSpanFromExprs(expr, right)
      };
    }

    return expr;
  }

  /**
   * Parse addition and subtraction
   */
  private parseAddition(): AST.Expression {
    let expr = this.parseMultiplication();

    while (this.match('PLUS') || this.match('MINUS')) {
      const operator = this.previous().type === 'PLUS' ? '+' : '-';
      const right = this.parseMultiplication();
      expr = {
        type: 'BinaryExpression',
        operator,
        left: expr,
        right,
        span: this.createSpanFromExprs(expr, right)
      };
    }

    return expr;
  }

  /**
   * Parse multiplication, division, modulo
   */
  private parseMultiplication(): AST.Expression {
    let expr = this.parseUnary();

    while (this.match('MULTIPLY') || this.match('DIVIDE') || this.match('MODULO')) {
      const token = this.previous();
      let operator: AST.BinaryOperator;

      switch (token.type) {
        case 'MULTIPLY': operator = '*'; break;
        case 'DIVIDE': operator = '/'; break;
        case 'MODULO': operator = '%'; break;
        default: throw this.error(token, 'Unexpected operator');
      }

      const right = this.parseUnary();
      expr = {
        type: 'BinaryExpression',
        operator,
        left: expr,
        right,
        span: this.createSpanFromExprs(expr, right)
      };
    }

    return expr;
  }

  /**
   * Parse unary expressions (!, -, +)
   */
  private parseUnary(): AST.Expression {
    if (this.match('NOT') || this.match('MINUS') || this.match('PLUS')) {
      const token = this.previous();
      let operator: '!' | '-' | '+';

      switch (token.type) {
        case 'NOT': operator = '!'; break;
        case 'MINUS': operator = '-'; break;
        case 'PLUS': operator = '+'; break;
        default: throw this.error(token, 'Unexpected unary operator');
      }

      const expr = this.parseUnary();

      return {
        type: 'UnaryExpression',
        operator,
        operand: expr,
        span: this.createSpanFromTokenAndExpr(token, expr)
      };
    }

    return this.parseCall();
  }

  /**
   * Parse call expressions
   */
  private parseCall(): AST.Expression {
    let expr = this.parsePrimary();

    while (true) {
      if (this.match('LEFT_PAREN')) {
        // Function call
        const args: AST.Expression[] = [];

        if (!this.check('RIGHT_PAREN')) {
          do {
            args.push(this.parseExpression());
          } while (this.match('COMMA'));
        }

        const rightParenToken = this.consume('RIGHT_PAREN', 'Expected ")" after arguments');

        expr = {
          type: 'CallExpression',
          callee: expr,
          arguments: args,
          span: this.createSpanFromTokenAndExpr(rightParenToken, expr)
        };
      } else if (this.match('DOT')) {
        // Member access (dot notation)
        const property = this.consume('IDENTIFIER', 'Expected property name after "."');

        expr = {
          type: 'MemberExpression',
          object: expr,
          property: property.value,
          computed: false,
          span: this.createSpanFromExprs(expr, { span: property.span } as AST.Expression)
        };
      } else if (this.match('LEFT_BRACKET')) {
        // Member access (bracket notation)
        const property = this.parseExpression();
        this.consume('RIGHT_BRACKET', 'Expected "]" after property');

        expr = {
          type: 'MemberExpression',
          object: expr,
          property,
          computed: true,
          span: this.createSpanFromExprs(expr, property)
        };
      } else {
        break;
      }
    }

    return expr;
  }

  /**
   * Parse primary expressions
   */
  private parsePrimary(): AST.Expression {
    // Handle numbers with units
    if (this.match('NUMBER')) {
      const token = this.previous();
      const match = token.value.match(/^(-?\d+(?:\.\d+)?)(px|em|rem|%|vh|vw|deg|rad|ms|s)?$/);
      if (match) {
        return {
          type: 'Literal',
          valueType: 'number',
          value: parseFloat(match[1]),
          unit: match[2],
          span: this.createSpanFromToken(token)
        };
      }
    }

    // Handle strings
    if (this.match('STRING')) {
      const token = this.previous();
      return {
        type: 'Literal',
        valueType: 'string',
        value: this.stripQuotes(token.value),
        span: this.createSpanFromToken(token)
      };
    }

    // Handle colors
    if (this.match('COLOR')) {
      const token = this.previous();
      return {
        type: 'Literal',
        valueType: 'color',
        value: token.value,
        span: this.createSpanFromToken(token)
      };
    }

    // Handle variables
    if (this.match('VARIABLE')) {
      const token = this.previous();
      return {
        type: 'Variable',
        name: token.value.substring(1),
        span: this.createSpanFromToken(token)
      };
    }

    // Handle identifiers (for CSS values like "white", "center", etc.)
    if (this.match('IDENTIFIER')) {
      const token = this.previous();
      return {
        type: 'Literal',
        valueType: 'string',
        value: token.value,
        span: this.createSpanFromToken(token)
      };
    }

    // Handle parent selector
    if (this.match('AMPERSAND')) {
      const token = this.previous();
      return {
        type: 'Variable',
        name: '&',
        span: this.createSpanFromToken(token)
      };
    }

    // Handle grouped expressions
    if (this.match('LEFT_PAREN')) {
      const expr = this.parseExpression();
      this.consume('RIGHT_PAREN', 'Expected ")" after expression');
      return expr;
    }

    // Handle list literals
    if (this.match('LEFT_BRACKET')) {
      return this.parseListLiteral();
    }

    // Handle object literals
    if (this.match('LEFT_BRACE')) {
      if (this.isObjectLiteral()) {
        return this.parseObjectLiteral();
      }
      throw this.error(this.peek(), 'Unexpected "{" in expression');
    }

    throw this.error(this.peek(), 'Expected expression');
  }

  private isObjectLiteral(): boolean {
    if (this.isAtEnd()) return false;

    // Save current position to look ahead
    let lookahead = this.current;

    // Skip whitespace tokens
    while (lookahead < this.tokens.length && this.tokens[lookahead].type === 'WHITESPACE') {
      lookahead++;
    }

    if (lookahead >= this.tokens.length) return false;

    // Check for the pattern: IDENTIFIER followed by COLON
    // This indicates an object property
    if (this.tokens[lookahead].type === 'IDENTIFIER') {
      // Look ahead for a colon
      let nextPos = lookahead + 1;
      while (nextPos < this.tokens.length && this.tokens[nextPos].type === 'WHITESPACE') {
        nextPos++;
      }

      if (nextPos < this.tokens.length && this.tokens[nextPos].type === 'COLON') {
        return true; // Found property pattern
      }
    }

    // Check for string key followed by colon
    if (this.tokens[lookahead].type === 'STRING') {
      let nextPos = lookahead + 1;
      while (nextPos < this.tokens.length && this.tokens[nextPos].type === 'WHITESPACE') {
        nextPos++;
      }

      if (nextPos < this.tokens.length && this.tokens[nextPos].type === 'COLON') {
        return true; // Found property pattern
      }
    }

    // Check for closing brace immediately - empty object
    if (this.tokens[lookahead].type === 'RIGHT_BRACE') {
      return true; // Empty object {}
    }

    // Check if it looks like a code block (has statements like variable declarations, if statements, etc.)
    // Statement-starting tokens indicate it's a code block
    const statementStarters = [
      'VARIABLE', 'IF', 'FOR', 'WHILE', 'RETURN', 'DEFINE', 'CONST', 'WRITE', 'PUBLIC', 'PRIVATE'
    ];

    if (statementStarters.includes(this.tokens[lookahead].type)) {
      return false; // It's a code block, not an object literal
    }

    // Default to false - treat as code block
    return false;
  }
  /**
   * Parse list literal: [1, 2, 3]
   */
  private parseListLiteral(): AST.ListExpression {
    const startToken = this.previous();

    const elements: AST.Expression[] = [];

    if (!this.check('RIGHT_BRACKET')) {
      do {
        elements.push(this.parseExpression());
      } while (this.match('COMMA'));
    }

    this.consume('RIGHT_BRACKET', 'Expected "]" after list');

    const endToken = this.previous();

    return {
      type: 'ListExpression',
      elements,
      span: this.createSpanFromTokens(startToken, endToken)
    };
  }

  /**
   * Parse object literal: { key: value }
   */
  private parseObjectLiteral(): AST.ObjectExpression {
    const startToken = this.previous();

    const properties: Array<{ key: string; value: AST.Expression }> = [];

    if (!this.check('RIGHT_BRACE')) {
      do {
        const keyToken = this.consume('IDENTIFIER', 'Expected property name');
        const key = keyToken.value;

        this.consume('COLON', 'Expected ":" after property name');

        const value = this.parseExpression();

        properties.push({ key, value });
      } while (this.match('COMMA'));
    }

    this.consume('RIGHT_BRACE', 'Expected "}" after object');

    const endToken = this.previous();

    return {
      type: 'ObjectExpression',
      properties,
      span: this.createSpanFromTokens(startToken, endToken)
    };
  }

  /**
   * Parse a block of statements (between { and })
   */
  private parseBlockStatements(): AST.Statement[] {
    const statements: AST.Statement[] = [];

    while (!this.check('RIGHT_BRACE') && !this.isAtEnd()) {
      const stmt = this.parseStatement();
      if (stmt) {
        statements.push(stmt);
      }
    }

    return statements;
  }

  // ==================== Helper Methods ====================

  private match(type: TokenType): boolean {
    if (this.check(type)) {
      this.advance();
      return true;
    }
    return false;
  }

  private check(type: TokenType): boolean {
    if (this.isAtEnd()) return false;
    return this.peek().type === type;
  }

  private checkNext(type: TokenType, ahead: number = 1): boolean {
    if (this.current + ahead >= this.tokens.length) return false;
    return this.tokens[this.current + ahead].type === type;
  }

  private advance(): Token {
    if (!this.isAtEnd()) this.current++;
    return this.previous();
  }

  private isAtEnd(): boolean {
    return this.current >= this.tokens.length;
  }

  private peek(): Token {
    return this.tokens[this.current];
  }

  private previous(): Token {
    return this.tokens[this.current - 1];
  }

  private consume(type: TokenType, message: string): Token {
    if (this.check(type)) return this.advance();
    throw this.error(this.peek(), message);
  }

  private error(token: Token, message: string): ParserError {
    return new ParserError(
      message,
      token.span,
      this.filePath
    );
  }

  private createSpanFromToken(token: Token): Span {
    return { ...token.span };
  }

  private createSpanFromTokens(start: Token, end: Token): Span {
    return {
      start: start.span.start,
      end: end.span.end,
      line: start.span.line,
      column: start.span.column,
      file: start.span.file,
      source: start.span.source
    };
  }

  private createSpanFromTokenAndExpr(token: Token, expr: AST.Expression): Span {
    return {
      start: token.span.start,
      end: expr.span.end,
      line: token.span.line,
      column: token.span.column,
      file: token.span.file,
      source: token.span.source
    };
  }

  private createSpanFromExprs(start: AST.Expression, end: AST.Expression): Span {
    return {
      start: start.span.start,
      end: end.span.end,
      line: start.span.line,
      column: start.span.column,
      file: start.span.file,
      source: start.span.source
    };
  }

  private stripQuotes(str: string): string {
    if ((str.startsWith('"') && str.endsWith('"')) ||
      (str.startsWith("'") && str.endsWith("'"))) {
      return str.substring(1, str.length - 1);
    }
    return str;
  }

  private debugToken(token: Token): void {
    console.log(`  Debug: Token ${token.type} = "${token.value}" at line ${token.span.line}, col ${token.span.column}`);
  }

  private debugCurrentPosition(): void {
    if (this.current < this.tokens.length) {
      const token = this.peek();
      console.log(`  Position: ${this.current}/${this.tokens.length} - Next token: ${token.type} = "${token.value}"`);
    } else {
      console.log(`  Position: ${this.current}/${this.tokens.length} - End of tokens`);
    }
  }
}