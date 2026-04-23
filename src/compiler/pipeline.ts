import { Lexer } from '../lexer/lexer';
import { Parser } from '../parser/parser';
import { SemanticAnalyzer } from '../analyzer/semantic';
import { CssGenerator } from '../generator/css-generator';
import { FileGraph } from './file-graph';
import { CompileCache } from './cache';
import { ErrorReporter } from '../utils/errors';
import * as fs from 'fs/promises';
import * as path from 'path';

export interface CompileOptions {
  output?: string;
  minify?: boolean;
  sourceMap?: boolean;
  watch?: boolean;
  force?: boolean;
  verbose?:boolean;
}

export interface CompileResult {
  success: boolean;
  css?: string;
  sourceMap?: string;
  files?: Array<{ input: string; output: string; size: number; sourceMap?: string }>;
  errors?: string[];
}

export class Compiler {
  private lexer = new Lexer();
  private parser = new Parser();
  private analyzer = new SemanticAnalyzer();
  private generator = new CssGenerator();
  private fileGraph = new FileGraph();
  private cache = new CompileCache();
  private errors = new ErrorReporter();

  /**
   * Main compilation pipeline
   */
  async compile(entryPoints: string[], options: CompileOptions = {}): Promise<CompileResult> {
    const startTime = Date.now();
    
    try {
      // Initialize cache
      await this.cache.initialize();

      // Phase 1: Discover files
      console.log('Discovering files...');
      const files = await this.discoverFiles(entryPoints);
      console.log(`   Found ${files.length} XCSS files`);

      // Phase 2: Build dependency graph
      console.log('Building dependency graph...');
      await this.fileGraph.build(files);
      
      // Phase 3: Check circular dependencies
      console.log('Checking for circular dependencies...');
      const cycles = this.fileGraph.detectCycles();
      if (cycles.length > 0) {
        return {
          success: false,
          errors: cycles.map(c => `Circular dependency detected: ${c.join(' -> ')}`)
        };
      }
      console.log('   No circular dependencies found');

      // Phase 4: Process in topological order
      console.log('Processing files...');
      const order = this.fileGraph.topologicalSort();
      const results: Map<string, string> = new Map();
      const sourceMaps: Map<string, string> = new Map();
      
      let compiled = 0;
      let cached = 0;

      for (const file of order) {
        // Check cache
        if (!options.force && await this.cache.isValid(file)) {
          let cached: any = await this.cache.get(file);
          if (cached) {
            results.set(file, cached);
            cached++;
            continue;
          }
        }
        
        // Compile file
        console.log(`   📄 ${path.basename(file)}...`);
        const result = await this.compileFile(file, options);
        
        if (!result.success) {
          return result;
        }
        
        results.set(file, result.css!);
        if (result.sourceMap) {
          sourceMaps.set(file, result.sourceMap);
        }
        
        // Update cache
        await this.cache.update(file, result.css!, this.fileGraph.getDependencies(file), result.sourceMap);
        
        compiled++;
      }

      console.log(`   ✅ ${compiled} files compiled, ${cached} files from cache`);

      // Phase 5: Write outputs
      console.log('Writing output files...');
      const writtenFiles = await this.writeOutputs(results, sourceMaps, options);
      
      const endTime = Date.now();
      console.log(`Compilation complete in ${endTime - startTime}ms`);

      return {
        success: true,
        files: writtenFiles
      };

    } catch (error) {
      console.error('💥 Compilation failed:', error);
      return {
        success: false,
        errors: [error instanceof Error ? error.message : String(error)]
      };
    }
  }

  /**
   * Compile a single file
   */
  private async compileFile(filePath: string, options: CompileOptions): Promise<CompileResult> {
  try {
    // Read source
    const source = await fs.readFile(filePath, 'utf-8');
    console.log(`   Reading file: ${filePath}`);
    console.log(`   Source length: ${source.length} characters`);
    
    // Lexical analysis
    console.log(`   Lexing...`);
    const tokens = this.lexer.tokenize(source, filePath);
    console.log(`   Generated ${tokens.length} tokens`);
    
    // Check for lexer errors
    const lexerErrors = tokens.filter(t => t.type === 'UNKNOWN');
    if (lexerErrors.length > 0) {
      console.error(`   ❌ Found ${lexerErrors.length} unknown tokens`);
      return {
        success: false,
        errors: lexerErrors.map(t => 
          `Unknown token '${t.value}' at ${t.span.file}:${t.span.line}:${t.span.column}`
        )
      };
    }
    
    // Parsing
    console.log(`    Parsing...`);
    const ast = this.parser.parse(tokens, filePath);
    if (!ast) {
      console.error(`   ❌ Parse failed with ${this.parser.errors.length} errors`);
      this.parser.errors.forEach((err, i) => {
        console.error(`      ${i}: ${err}`);
      });
      return {
        success: false,
        errors: this.parser.errors
      };
    }
    
    console.log(`   ✅ Parse successful`);
    
    // Semantic analysis
    console.log(`   🔍 Semantic analysis...`);
    const analysis = this.analyzer.analyze(ast);
    if (!analysis.success) {
      console.error(`   ❌ Semantic analysis failed with ${analysis.errors.length} errors`);
      analysis.errors.forEach((err, i) => {
        console.error(`      ${i}: ${err}`);
      });
      return {
        success: false,
        errors: analysis.errors
      };
    }
    
    console.log(`   ✅ Semantic analysis successful`);
    
    // CSS Generation
    console.log(`   🎨 Generating CSS...`);
    const css = this.generator.generate(ast, analysis.symbols);
    console.log(`   ✅ Generated ${css.length} characters of CSS`);
    
    // Minify if requested
    const finalCss = options.minify ? this.minify(css) : css;
    
    // Generate source map if requested
    let sourceMap: string | undefined;
    if (options.sourceMap) {
      sourceMap = this.generateSourceMap(finalCss, filePath);
    }
    
    return {
      success: true,
      css: finalCss,
      sourceMap
    };

  } catch (error) {
    console.error(`   💥 Compilation error:`, error);
    return {
      success: false,
      errors: [error instanceof Error ? error.message : String(error)]
    };
  }
}

  /**
   * Write output files to disk
   */
  private async writeOutputs(
    results: Map<string, string>, 
    sourceMaps: Map<string, string>,
    options: CompileOptions
  ): Promise<Array<{ input: string; output: string; size: number; sourceMap?: string }>> {
    const outputDir = options.output || 'dist';
    const writtenFiles: Array<{ input: string; output: string; size: number; sourceMap?: string }> = [];

    // Create output directory if it doesn't exist
    await fs.mkdir(outputDir, { recursive: true });

    for (const [inputFile, css] of results) {
      // Determine output filename
      const baseName = path.basename(inputFile, '.xcss');
      const outputFile = path.join(outputDir, `${baseName}.css`);
      
      // Write CSS file
      await fs.writeFile(outputFile, css);
      
      const stats = await fs.stat(outputFile);
      
      const fileInfo: { input: string; output: string; size: number; sourceMap?: string } = {
        input: inputFile,
        output: outputFile,
        size: stats.size
      };

      // Write source map if exists
      const sourceMap = sourceMaps.get(inputFile);
      if (sourceMap && options.sourceMap) {
        const sourceMapFile = `${outputFile}.map`;
        await fs.writeFile(sourceMapFile, sourceMap);
        fileInfo.sourceMap = sourceMapFile;
        
        // Append source map reference to CSS
        const cssWithRef = `${css}\n/*# sourceMappingURL=${path.basename(sourceMapFile)} */`;
        await fs.writeFile(outputFile, cssWithRef);
      }

      writtenFiles.push(fileInfo);
    }

    return writtenFiles;
  }

  /**
   * Discover all XCSS files from entry points
   */
  private async discoverFiles(entryPoints: string[]): Promise<string[]> {
    const files = new Set<string>();
    
    for (const entry of entryPoints) {
      try {
        const stats = await fs.stat(entry);
        
        if (stats.isFile()) {
          if (entry.endsWith('.xcss')) {
            files.add(entry);
          }
        } else if (stats.isDirectory()) {
          await this.discoverFilesInDirectory(entry, files);
        }
      } catch (error) {
        console.warn(`Warning: Could not access ${entry}: ${error}`);
      }
    }
    
    return Array.from(files);
  }

  /**
   * Recursively discover XCSS files in a directory
   */
  private async discoverFilesInDirectory(dir: string, files: Set<string>): Promise<void> {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      if (entry.isDirectory()) {
        await this.discoverFilesInDirectory(fullPath, files);
      } else if (entry.isFile() && entry.name.endsWith('.xcss')) {
        files.add(fullPath);
      }
    }
  }

  /**
   * Get output path for a file
   */
  private getOutputPath(inputFile: string, options: CompileOptions): string {
    const outputDir = options.output || 'dist';
    const baseName = path.basename(inputFile, '.xcss');
    return path.join(outputDir, `${baseName}.css`);
  }

  /**
   * Minify CSS
   */
  private minify(css: string): string {
    return css
      // Remove comments
      .replace(/\/\*[\s\S]*?\*\//g, '')
      // Remove whitespace
      .replace(/\s+/g, ' ')
      .replace(/\s*({|}|;|,|:)\s*/g, '$1')
      // Remove unnecessary semicolons
      .replace(/;}/g, '}')
      // Trim
      .trim();
  }

  /**
   * Generate source map
   */
  private generateSourceMap(css: string, inputFile: string): string {
    // Simple source map generation
    // In a real implementation, you'd want to use a proper source map library
    const sourceMap = {
      version: 3,
      file: path.basename(inputFile, '.xcss') + '.css',
      sources: [inputFile],
      names: [],
      mappings: '' // This would need proper mapping generation
    };
    
    return JSON.stringify(sourceMap, null, 2);
  }

  /**
   * Watch for changes and recompile
   */
  async watch(entryPoints: string[], options: CompileOptions = {}): Promise<void> {
    console.log('👀 Watching for changes...');
    
    // Initial compilation
    await this.compile(entryPoints, options);
    
    // Set up file watcher
    const chokidar = require('chokidar');
    const watcher = chokidar.watch(entryPoints, {
      persistent: true,
      ignoreInitial: true,
      awaitWriteFinish: {
        stabilityThreshold: 100,
        pollInterval: 50
      }
    });

    watcher
      .on('change', async (file: string) => {
        console.log(`\n📝 File changed: ${file}`);
        await this.compile(entryPoints, { ...options, force: true });
      })
      .on('add', async (file: string) => {
        if (file.endsWith('.xcss')) {
          console.log(`\n➕ File added: ${file}`);
          await this.compile(entryPoints, { ...options, force: true });
        }
      })
      .on('unlink', async (file: string) => {
        if (file.endsWith('.xcss')) {
          console.log(`\n➖ File removed: ${file}`);
          await this.cache.invalidate(file);
        }
      });

    // Handle process termination
    process.on('SIGINT', async () => {
      console.log('\n👋 Shutting down...');
      await watcher.close();
      process.exit(0);
    });
  }

  /**
   * Clear cache
   */
  async clearCache(): Promise<void> {
    await this.cache.clear();
    console.log('🗑️  Cache cleared');
  }

  /**
   * Get cache statistics
   */
  async getCacheStats() {
    return this.cache.getStats();
  }
}