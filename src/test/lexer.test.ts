import { Lexer } from '../lexer/lexer';

describe('Lexer', () => {
  it('should tokenize variables', () => {
    const lexer = new Lexer();
    const tokens = lexer.tokenize('$my-var = 42;', 'test.xcss');
    
    expect(tokens[0].type).toBe('VARIABLE');
    expect(tokens[0].value).toBe('$my-var');
    expect(tokens[1].type).toBe('ASSIGN');
    expect(tokens[2].type).toBe('NUMBER');
    expect(tokens[2].value).toBe('42');
  });
  
  it('should handle module annotation', () => {
    const lexer = new Lexer();
    const tokens = lexer.tokenize('/&__MODULE__&/', 'test.xcss');
    
    expect(tokens[0].type).toBe('MODULE_ANNOTATION');
    expect(tokens[0].value).toBe('/&__MODULE__&/');
  });
  
  it('should handle CSS selectors', () => {
    const lexer = new Lexer();
    const tokens = lexer.tokenize('.class-name', 'test.xcss');
    
    expect(tokens[0].type).toBe('DOT');
    expect(tokens[1].type).toBe('IDENTIFIER');
  });
  
  it('should handle colors vs IDs', () => {
    const lexer = new Lexer();
    
    const colorTokens = lexer.tokenize('#ff0000', 'test.xcss');
    expect(colorTokens[0].type).toBe('COLOR');
    
    const idTokens = lexer.tokenize('#my-id', 'test.xcss');
    expect(idTokens[0].type).toBe('HASH');
  });
});