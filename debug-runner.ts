import { Lexer } from './src/lexer/lexer';
import { Parser } from './src/parser/parser';
import * as fs from 'fs';
import * as path from 'path';

async function debug() {
  const filePath = process.argv[2] || 'examples/simple-test.xcss';
  console.log(`\n🔍 Debugging: ${filePath}\n`);
  
  // Read file
  const source = await fs.readFileSync(filePath, 'utf-8');
  console.log(`Source length: ${source.length} characters\n`);
  
  // Lexer
  console.log('=== LEXER OUTPUT ===');
  const lexer = new Lexer();
  const tokens = lexer.tokenize(source, filePath);
  
  tokens.forEach((token, i) => {
    console.log(`${i}: ${token.type.padEnd(20)} "${token.value}" at line ${token.span.line}`);
  });
  
  console.log(`\nTotal tokens: ${tokens.length}\n`);
  
  // Parser
  console.log('=== PARSER OUTPUT ===');
  const parser = new Parser();
  parser.setDebug(true);
  const ast = parser.parse(tokens, filePath);
  
  if (ast) {
    console.log('\n✅ Parse successful!');
  } else {
    console.log('\n❌ Parse failed!');
    console.log('Errors:');
    parser.errors.forEach(err => console.log(`  ${err}`));
  }
}

debug().catch(console.error);