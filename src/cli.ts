#!/usr/bin/env node

import { Command } from 'commander';
import { Compiler } from './compiler/pipeline';
import { Lexer } from './lexer/lexer';
import { Parser } from './parser/parser';
import { SemanticAnalyzer } from './analyzer/semantic';
import { CssGenerator } from './generator/css-generator';
import * as fs from 'fs';
import * as path from 'path';
import * as chokidar from 'chokidar';

const program = new Command();

// Simple logging functions
const log = {
  error: (msg: string, ...args: any[]) => console.error(`❌ ${msg}`, ...args),
  warn: (msg: string, ...args: any[]) => console.warn(`⚠️  ${msg}`, ...args),
  info: (msg: string, ...args: any[]) => console.log(`ℹ️  ${msg}`, ...args),
  debug: (msg: string, ...args: any[]) => console.log(`🔍 ${msg}`, ...args),
  success: (msg: string, ...args: any[]) => console.log(`✅ ${msg}`, ...args)
};

program
  .name('xcss')
  .description('XCSS Preprocessor - A modern CSS preprocessor')
  .version('0.1.0');

// Build command
program
  .command('build')
  .description('Build XCSS files to CSS')
  .argument('<input>', 'Input file or directory')
  .option('-o, --output <dir>', 'Output directory', 'dist')
  .option('-m, --minify', 'Minify output', false)
  .option('-s, --source-map', 'Generate source maps', false)
  .option('-v, --verbose', 'Verbose output', false)
  .option('-f, --force', 'Force rebuild', false)
  .option('-w, --watch', 'Watch for changes', false)
  .action(async (input, options) => {
    const compiler = new Compiler();
    
    const compile = async () => {
      try {
        if (options.verbose) {
          log.debug(`Compiling ${input}...`);
        }
        
        const result = await compiler.compile([input], {
          output: options.output,
          minify: options.minify,
          sourceMap: options.sourceMap,
          force: options.force,
          verbose: options.verbose
        });
        
        if (result.success) {
          log.success('Build completed successfully!');
          if (result.files && options.verbose) {
            result.files.forEach(file => {
              log.debug(`${file.input} → ${file.output} (${file.size} bytes)`);
              if (file.sourceMap) {
                log.debug(`  Source map: ${file.sourceMap}`);
              }
            });
          }
          log.info(`Output directory: ${options.output}`);
          return true;
        } else {
          log.error('Build failed!');
          if (result.errors) {
            result.errors.forEach(err => console.error(`  ${err}`));
          }
          return false;
        }
      } catch (error) {
        log.error('Unexpected error:', error);
        return false;
      }
    };
    
    // Initial build
    await compile();
    
    // Watch mode
    if (options.watch) {
      log.info(`\n👀 Watching for changes in ${input}...`);
      
      const watcher = chokidar.watch(input, {
        persistent: true,
        ignoreInitial: true,
        awaitWriteFinish: {
          stabilityThreshold: 100,
          pollInterval: 50
        }
      });
      
      watcher
        .on('change', async (file) => {
          log.info(`\n📝 File changed: ${file}`);
          await compile();
        })
        .on('add', async (file) => {
          if (file.endsWith('.xcss')) {
            log.info(`\n➕ File added: ${file}`);
            await compile();
          }
        })
        .on('unlink', async (file) => {
          if (file.endsWith('.xcss')) {
            log.info(`\n➖ File removed: ${file}`);
            await compile();
          }
        });
      
      // Handle process termination
      process.on('SIGINT', () => {
        log.info('\n👋 Shutting down watcher...');
        watcher.close();
        process.exit(0);
      });
    }
  });

// Run command - matches your debug-runner.ts behavior
program
  .command('run')
  .description('Compile a single XCSS file (like debug-runner)')
  .argument('<file>', 'Input XCSS file')
  .option('-o, --output <file>', 'Output CSS file')
  .option('-v, --verbose', 'Verbose output', false)
  .action(async (file, options) => {
    try {
      log.info(`Compiling: ${file}`);
      
      // Read the file
      const source = fs.readFileSync(file, 'utf-8');
      if (options.verbose) {
        log.debug(`Read ${source.length} characters from ${file}`);
      }
      
      // Initialize components
      const lexer = new Lexer();
      const parser = new Parser();
      const analyzer = new SemanticAnalyzer();
      const generator = new CssGenerator();
      
      // Tokenize
      if (options.verbose) {
        log.debug('Tokenizing...');
      }
      const tokens = lexer.tokenize(source, file);
      
      if (options.verbose) {
        log.debug(`Generated ${tokens.length} tokens`);
        // Show first 20 tokens
        tokens.slice(0, 20).forEach((token, i) => {
          log.debug(`  ${i}: ${token.type} = "${token.value}" at line ${token.span.line}`);
        });
      }
      
      // Check for lexer errors
      const lexerErrors = tokens.filter(t => t.type === 'UNKNOWN');
      if (lexerErrors.length > 0) {
        log.error(`Found ${lexerErrors.length} unknown tokens`);
        lexerErrors.forEach(err => {
          console.error(`  Unknown token "${err.value}" at line ${err.span.line}, col ${err.span.column}`);
        });
        process.exit(1);
      }
      
      // Parse
      if (options.verbose) {
        log.debug('Parsing...');
      }
      const ast = parser.parse(tokens, file);
      if (!ast) {
        log.error('Parse failed!');
        parser.errors.forEach(err => console.error(`  ${err}`));
        process.exit(1);
      }
      if (options.verbose) {
        log.debug('Parse successful');
      }
      
      // Semantic analysis
      if (options.verbose) {
        log.debug('Semantic analysis...');
      }
      const analysis = analyzer.analyze(ast);
      if (!analysis.success) {
        log.error('Semantic analysis failed!');
        analysis.errors.forEach(err => console.error(`  ${err}`));
        process.exit(1);
      }
      if (options.verbose) {
        log.debug('Semantic analysis successful');
      }
      
      // Generate CSS
      if (options.verbose) {
        log.debug('Generating CSS...');
      }
      const css = generator.generate(ast, analysis.symbols);
      
      // Write output
      const outputFile = options.output || file.replace(/\.xcss$/, '.css');
      fs.writeFileSync(outputFile, css);
      
      log.success(`Compiled ${file} → ${outputFile} (${css.length} bytes)`);
      
      if (options.verbose) {
        log.debug('\nGenerated CSS:');
        log.debug('-'.repeat(40));
        console.log(css);
        log.debug('-'.repeat(40));
      }
      
    } catch (error) {
      log.error('Compilation failed:', error);
      process.exit(1);
    }
  });

// Watch command
program
  .command('watch')
  .description('Watch for changes and recompile')
  .argument('<input>', 'Input file or directory')
  .option('-o, --output <dir>', 'Output directory', 'dist')
  .option('-m, --minify', 'Minify output', false)
  .option('-s, --source-map', 'Generate source maps', false)
  .option('-v, --verbose', 'Verbose output', false)
  .action(async (input, options) => {
    // Call build with watch flag
    const watchArgs = ['node', 'xcss', 'build', input, '--watch'];
    if (options.output) watchArgs.push('-o', options.output);
    if (options.minify) watchArgs.push('-m');
    if (options.sourceMap) watchArgs.push('-s');
    if (options.verbose) watchArgs.push('-v');
    
    await program.parseAsync(watchArgs);
  });

// Init command - create a new project
program
  .command('init')
  .description('Initialize a new XCSS project')
  .option('-y, --yes', 'Skip prompts and use defaults', false)
  .action(async (options) => {
    const projectName = path.basename(process.cwd());
    
    log.info(`Initializing XCSS project: ${projectName}`);
    
    // Create directory structure
    const srcDir = 'src';
    const distDir = 'dist';
    
    if (!fs.existsSync(srcDir)) {
      fs.mkdirSync(srcDir, { recursive: true });
      log.info(`Created ${srcDir}/ directory`);
    }
    
    if (!fs.existsSync(distDir)) {
      fs.mkdirSync(distDir, { recursive: true });
      log.info(`Created ${distDir}/ directory`);
    }
    
    // Create package.json if it doesn't exist
    if (!fs.existsSync('package.json')) {
      const packageJson = {
        name: projectName,
        version: '0.1.0',
        description: 'XCSS Project',
        scripts: {
          'build': 'xcss build src',
          'watch': 'xcss watch src',
          'clean': 'rm -rf dist'
        }
      };
      fs.writeFileSync('package.json', JSON.stringify(packageJson, null, 2));
      log.info('Created package.json');
    }
    
    // Create example module
    const moduleFile = path.join(srcDir, '_variables.xcss');
    const moduleContent = `/$__MODULE__$/
// Variables and mixins

public {
    // Color palette
    $primary = #3498db;
    $secondary = #2ecc71;
    $danger = #e74c3c;
    $dark = #2c3e50;
    $light = #ecf0f1;
    
    // Spacing
    $spacing = 8px;
    
    // Breakpoints
    $breakpoints = [576px, 768px, 992px, 1200px];
    
    // Mixins
    define mixin $button($color, $padding = $spacing * 2) {
        background: $color;
        border: none;
        padding: $padding;
        color: white;
        border-radius: 4px;
        cursor: pointer;
        transition: all 0.2s ease;
        
        &:hover {
            background: Color.darken($color, 10);
        }
        
        &:disabled {
            opacity: 0.6;
            cursor: not-allowed;
        }
    }
}
`;
    fs.writeFileSync(moduleFile, moduleContent);
    log.info(`Created ${moduleFile}`);
    
    // Create example generator
    const generatorFile = path.join(srcDir, 'main.xcss');
    const generatorContent = `// Main stylesheet
import {
    $primary,
    $secondary,
    $danger,
    $spacing,
    $button,
    $breakpoints
} from "./_variables.xcss";

write {
    * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
    }
    
    body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        line-height: 1.5;
        color: $dark;
        background: $light;
    }
    
    .container {
        max-width: 1200px;
        margin: 0 auto;
        padding: 0 $spacing * 2;
    }
    
    .btn {
        display: inline-block;
        
        &-primary {
            include $button($primary);
        }
        
        &-secondary {
            include $button($secondary);
        }
        
        &-danger {
            include $button($danger);
        }
    }
    
    // Responsive utilities
    for ($i = 0; $i < List.length($breakpoints); $i++) {
        $bp = $breakpoints[$i];
        
        @media (min-width: $bp) {
            .text-center-md {
                text-align: center;
            }
        }
    }
    
    // Math example
    $columns = 12;
    $gutter = 30px;
    
    .row {
        display: flex;
        flex-wrap: wrap;
        margin: 0 -($gutter / 2);
    }
    
    for ($i = 1; $i <= $columns; $i++) {
        $width = Math.round(($i / $columns * 100) * 100) / 100;
        
        .col-$i {
            width: $width + %;
            padding: 0 $gutter / 2;
        }
    }
}
`;
    fs.writeFileSync(generatorFile, generatorContent);
    log.info(`Created ${generatorFile}`);
    
    // Create .gitignore
    const gitignore = `dist/
node_modules/
.xcss-cache/
*.log
`;
    fs.writeFileSync('.gitignore', gitignore);
    log.info('Created .gitignore');
    
    log.success('Project initialized successfully!');
    console.log('\nNext steps:');
    console.log('  1. npm install');
    console.log('  2. npm run build');
    console.log('  3. npm run watch');
  });

// Version command
program
  .command('version')
  .description('Show version information')
  .action(() => {
    const pkg = require('../package.json');
    console.log(`xcss v${pkg.version}`);
    console.log(`Node.js ${process.version}`);
    console.log(`Platform: ${process.platform} ${process.arch}`);
  });

// Parse arguments
program.parse(process.argv);

// If no command provided, show help
if (!process.argv.slice(2).length) {
  program.help();
}