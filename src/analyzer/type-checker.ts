import { BinaryExpression, UnaryExpression, Literal } from "../parser/ast";
import { Span } from "../lexer/token";
import { Type } from "./symbol-table";
import { SemanticError } from "../utils/errors";

export class TypeChecker {
    private errors: SemanticError[] = [];


  checkBinaryExpression(
    expr: BinaryExpression,
    leftType: Type,
    rightType: Type
  ): Type {
    switch (expr.operator) {
      case '+':
      case '-':
      case '*':
      case '/':
        return this.checkArithmetic(leftType, rightType, expr.operator, expr.span);
      case '==':
      case '!=':
      case '<':
      case '>':
      case '<=':
      case '>=':
        return this.checkComparison(leftType, rightType, expr.operator, expr.span);
      case '&&':
      case '||':
        return this.checkLogical(leftType, rightType, expr.operator, expr.span);
        case '??':
            return this.checkNullish(leftType, rightType, expr.span)
      default:
        throw new SemanticError(`Unknown operator: ${expr.operator}`, expr.span);
    }
  }
  
  private checkArithmetic(left: Type, right: Type, operator: String, span: Span): Type {
    // Handle unit arithmetic
    if (left.kind === 'unit' && right.kind === 'unit') {
      if (left.unit === right.unit) {
        return left;
      }
      // px + em -> template to calc()
      return { kind: 'any', unit: 'calc' };
    }
    
    //Unit + number = unit
    if (left.kind === 'unit' && this.isNumeric(right)){
        return left;
    }

    //Number + unit = unit
    if (this.isNumeric(left) && right.kind === 'unit'){
        return right;
    }

    // Number + Number = Number
    if (this.isNumeric(left) && this.isNumeric(right)) {
      return { kind: 'float' };
    }

    throw new SemanticError(`Cannot apply arithmetic operator '${operator}' to ${left.kind} and ${right.kind}`, span);
  }
  
  private isNumeric(type: Type): boolean {
    return type.kind === 'int' || type.kind === 'float' || type.kind === 'unit';
  }

  // Check comparison operations
   private checkComparison(left: Type, right: Type, operator: string, span: Span): Type {
    // Check if types are comparable
    if (this.areComparable(left, right)) {
      return { kind: 'boolean' };
    }
    
    throw new SemanticError(
      `Cannot compare ${left.kind} with ${right.kind} using operator '${operator}'`,
      span
    );
  }

  private checkLogical(left: Type, right: Type, operator: string, span: Span): Type {
    // Check if types can be coerced to boolean
    if (this.canCoerceToBoolean(left) && this.canCoerceToBoolean(right)) {
      return { kind: 'boolean' };
    }
    
    throw new SemanticError(
      `Cannot apply logical operator '${operator}' to types ${left.kind} and ${right.kind}`,
      span
    );
  }

   private checkNullish(left: Type, right: Type, span: Span): Type {
    // Nullish coalescing returns the left type if not null/undefined, otherwise right type
    // For type checking, we need to find a common type
    if (this.areCompatible(left, right)) {
      return this.coalesceTypes(left, right);
    }
    
    throw new SemanticError(
      `Types ${left.kind} and ${right.kind} are not compatible for nullish coalescing`,
      span
    );
  }

  checkAssignment(targetType: Type, valueType: Type, span: Span): boolean {
    if (this.areCompatible(targetType, valueType)) {
      return true;
    }
    
    throw new SemanticError(
      `Cannot assign ${valueType.kind} to variable of type ${targetType.kind}`,
      span
    );
  }

  canCoerceToBoolean(type: Type): boolean {
    return ['boolean', 'int', 'float', 'string', 'list', 'json', 'any'].includes(type.kind);
  }

   areComparable(type1: Type, type2: Type): boolean {
    // Same type
    if (type1.kind === type2.kind) {
      // For units, need same unit
      if (type1.kind === 'unit' && type2.kind === 'unit') {
        return type1.unit === type2.unit;
      }
      return true;
    }
    
    // Numeric types are comparable
    if (this.isNumeric(type1) && this.isNumeric(type2)) {
      return true;
    }
    
    // Any type can be compared to any (with coercion)
    if (type1.kind === 'any' || type2.kind === 'any') {
      return true;
    }
    
    return false;
  }

  areCompatible(target: Type, value: Type): boolean {
    // Exact match
    if (target.kind === value.kind) {
      if (target.kind === 'unit' && value.kind === 'unit') {
        return target.unit === value.unit;
      }
      if (target.kind === 'list' && value.kind === 'list') {
        return this.areCompatible(target.elementType!, value.elementType!);
      }
      return true;
    }
    
    // Numeric compatibility
    if (this.isNumeric(target) && this.isNumeric(value)) {
      return true;
    }
    
    // Any is compatible with everything
    if (target.kind === 'any' || value.kind === 'any') {
      return true;
    }
    
    // Unitless number can be assigned to unit
    if (target.kind === 'unit' && value.kind === 'int' || value.kind === 'float') {
      return true;
    }
    
    return false;
  }

   coalesceTypes(type1: Type, type2: Type): Type {
    if (type1.kind === 'any') return type2;
    if (type2.kind === 'any') return type1;
    
    if (type1.kind === type2.kind) {
      if (type1.kind === 'unit') {
        return type1.unit === type2.unit ? type1 : { kind: 'unit', unit: 'calc' };
      }
      if (type1.kind === 'list') {
        return {
          kind: 'list',
          elementType: this.coalesceTypes(type1.elementType!, type2.elementType!)
        };
      }
      return type1;
    }
    
    if (this.isNumeric(type1) && this.isNumeric(type2)) {
      return { kind: 'float' };
    }
    
    // Default to any when types don't match
    return { kind: 'any' };
  }


  getCommonType(types: Type[]): Type {
    if (types.length === 0) return { kind: 'void' };
    
    let common = types[0];
    for (let i = 1; i < types.length; i++) {
      common = this.coalesceTypes(common, types[i]);
    }
    return common;
  }

   checkLiteral(literal: Literal, expectedType: Type): boolean {
    switch (expectedType.kind) {
      case 'int':
        return literal.valueType === 'number' && Number.isInteger(literal.value);
      case 'float':
        return literal.valueType === 'number';
      case 'string':
        return literal.valueType === 'string';
      case 'boolean':
        return literal.valueType === 'boolean';
      case 'color':
        return literal.valueType === 'color';
      case 'unit':
        return literal.valueType === 'number' && literal.unit === expectedType.unit;
      case 'any':
        return true;
      default:
        return false;
    }
  }

  inferFunctionReturnType(functionName: string, argTypes: Type[]): Type {
    // Built-in function type inference
    switch (functionName) {
      case 'Math.sqrt':
      case 'Math.abs':
      case 'Math.round':
      case 'Math.floor':
      case 'Math.ceil':
        return { kind: 'float' };
        
      case 'Math.pow':
      case 'Math.min':
      case 'Math.max':
        return this.getCommonType(argTypes);
        
      case 'Color.lighten':
      case 'Color.darken':
      case 'Color.mix':
      case 'Color.fade':
        return { kind: 'color' };
        
      case 'List.length':
        return { kind: 'int' };
        
      case 'List.push':
      case 'List.concat':
        if (argTypes[0]?.kind === 'list') {
          return argTypes[0];
        }
        return { kind: 'list', elementType: { kind: 'any' } };
        
      case 'String.length':
        return { kind: 'int' };
        
      case 'String.toUpperCase':
      case 'String.toLowerCase':
      case 'String.trim':
      case 'String.concat':
        return { kind: 'string' };
        
      default:
        return { kind: 'any' };
    }
  }

  addError(error: SemanticError): void {
    this.errors.push(error);
  }

  getErrors(): SemanticError[]{
    return this.errors;
  }

  clearErrors(): void {
    this.errors = [];
  }
}