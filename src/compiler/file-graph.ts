// src/compiler/file-graph.ts

import * as fs from 'fs/promises';
import * as path from 'path';

interface Node {
  id: string;
  path: string;
  kind: 'module' | 'generator';
  imports: string[];
}

export class FileGraph {
  private nodes: Map<string, Node> = new Map();
  private adjacency: Map<string, Set<string>> = new Map();
  private reverseAdjacency: Map<string, Set<string>> = new Map();

  /**
   * Build the dependency graph from a list of files
   */
  async build(files: string[]): Promise<void> {
    // First pass: scan all files
    for (const file of files) {
      const node = await this.scanFile(file);
      this.nodes.set(file, node);
      this.adjacency.set(file, new Set());
      this.reverseAdjacency.set(file, new Set());
    }
    
    // Second pass: build edges
    for (const file of files) {
      const node = this.nodes.get(file)!;
      
      for (const importPath of node.imports) {
        // Skip built-in modules
        if (importPath.startsWith('builtin:')) {
          continue;
        }
        
        // Resolve relative import
        const resolved = this.resolveImportPath(file, importPath);
        
        // Find matching node
        let found = false;
        for (const [targetFile] of this.nodes) {
          if (targetFile === resolved || targetFile.endsWith(importPath)) {
            this.adjacency.get(file)!.add(targetFile);
            this.reverseAdjacency.get(targetFile)!.add(file);
            found = true;
            break;
          }
        }
        
        if (!found) {
          console.warn(`Warning: Could not resolve import '${importPath}' in ${file}`);
        }
      }
    }
  }

  /**
   * Resolve an import path relative to the importing file
   */
  private resolveImportPath(importer: string, importPath: string): string {
    if (importPath.startsWith('.')) {
      // Relative import
      return path.resolve(path.dirname(importer), importPath);
    }
    // Absolute or module import - just return as is
    return importPath;
  }

  /**
   * Scan a single file to extract its imports and kind
   */
  private async scanFile(filePath: string): Promise<Node> {
    const content = await fs.readFile(filePath, 'utf-8');
    const lines = content.split('\n');
    
    // Check for module annotation
    const kind = lines[0].includes('__MODULE__') ? 'module' : 'generator';
    
    // Find imports
    const imports: string[] = [];
    
    // Match import statements: from "path" or from 'path'
    const importRegex = /from\s+["']([^"']+)["']/g;
    let match;
    
    while ((match = importRegex.exec(content)) !== null) {
      imports.push(match[1]);
    }
    
    // Also match built-in module imports: use Math;
    const useRegex = /use\s+([A-Z][a-zA-Z]+);/g;
    while ((match = useRegex.exec(content)) !== null) {
      // Mark built-in modules with a prefix to identify them later
      imports.push(`builtin:${match[1]}`);
    }
    
    return {
      id: filePath,
      path: filePath,
      kind,
      imports
    };
  }

  /**
   * Detect cycles in the dependency graph
   */
  detectCycles(): string[][] {
    const cycles: string[][] = [];
    const visited = new Set<string>();
    const stack = new Set<string>();
    
    const dfs = (node: string, path: string[]) => {
      if (stack.has(node)) {
        // Cycle detected - find the cycle in the path
        const cycleStart = path.indexOf(node);
        const cycle = path.slice(cycleStart);
        cycle.push(node); // Complete the cycle
        cycles.push(cycle);
        return;
      }
      
      if (visited.has(node)) return;
      
      visited.add(node);
      stack.add(node);
      path.push(node);
      
      const neighbors = this.adjacency.get(node) || new Set();
      for (const neighbor of neighbors) {
        dfs(neighbor, [...path]);
      }
      
      stack.delete(node);
    };
    
    for (const node of this.nodes.keys()) {
      if (!visited.has(node)) {
        dfs(node, []);
      }
    }
    
    return cycles;
  }

  /**
   * Get dependencies for a file (files it imports)
   */
  getDependencies(filePath: string): string[] {
    const deps = this.adjacency.get(filePath);
    return deps ? Array.from(deps) : [];
  }

  /**
   * Get dependents for a file (files that import it)
   */
  getDependents(filePath: string): string[] {
    const deps = this.reverseAdjacency.get(filePath);
    return deps ? Array.from(deps) : [];
  }

  /**
   * Get all files that depend on any of the given files
   */
  getTransitiveDependents(filePaths: string[]): Set<string> {
    const allDependents = new Set<string>();
    const queue = [...filePaths];
    
    while (queue.length > 0) {
      const current = queue.shift()!;
      const dependents = this.getDependents(current);
      
      for (const dep of dependents) {
        if (!allDependents.has(dep)) {
          allDependents.add(dep);
          queue.push(dep);
        }
      }
    }
    
    return allDependents;
  }

  /**
   * Get topological sort order of files
   */
  topologicalSort(): string[] {
    const visited = new Set<string>();
    const order: string[] = [];
    
    const dfs = (node: string) => {
      if (visited.has(node)) return;
      visited.add(node);
      
      const neighbors = this.adjacency.get(node) || new Set();
      for (const neighbor of neighbors) {
        dfs(neighbor);
      }
      
      order.unshift(node);
    };
    
    for (const node of this.nodes.keys()) {
      dfs(node);
    }
    
    return order;
  }

  /**
   * Get entry points (files with no dependents)
   */
  getEntryPoints(): string[] {
    const entries: string[] = [];
    
    for (const [file, node] of this.nodes) {
      if (node.kind === 'generator' && this.getDependents(file).length === 0) {
        entries.push(file);
      }
    }
    
    return entries;
  }

  /**
   * Get all modules
   */
  getModules(): string[] {
    const modules: string[] = [];
    
    for (const [file, node] of this.nodes) {
      if (node.kind === 'module') {
        modules.push(file);
      }
    }
    
    return modules;
  }

  /**
   * Get all generators
   */
  getGenerators(): string[] {
    const generators: string[] = [];
    
    for (const [file, node] of this.nodes) {
      if (node.kind === 'generator') {
        generators.push(file);
      }
    }
    
    return generators;
  }

  /**
   * Check if a file exists in the graph
   */
  hasFile(filePath: string): boolean {
    return this.nodes.has(filePath);
  }

  /**
   * Get node info for a file
   */
  getNode(filePath: string): Node | undefined {
    return this.nodes.get(filePath);
  }

  /**
   * Get all files in the graph
   */
  getAllFiles(): string[] {
    return Array.from(this.nodes.keys());
  }

  /**
   * Get graph statistics
   */
  getStats(): GraphStats {
    let totalImports = 0;
    let maxDependencies = 0;
    let maxDependents = 0;
    
    for (const file of this.nodes.keys()) {
      const deps = this.getDependencies(file).length;
      const depents = this.getDependents(file).length;
      
      totalImports += deps;
      maxDependencies = Math.max(maxDependencies, deps);
      maxDependents = Math.max(maxDependents, depents);
    }
    
    return {
      totalFiles: this.nodes.size,
      totalModules: this.getModules().length,
      totalGenerators: this.getGenerators().length,
      totalImports,
      averageDependencies: this.nodes.size > 0 ? totalImports / this.nodes.size : 0,
      maxDependencies,
      maxDependents,
      hasCycles: this.detectCycles().length > 0
    };
  }

  /**
   * Print graph visualization (for debugging)
   */
  printGraph(): void {
    console.log('\n=== File Dependency Graph ===\n');
    
    for (const [file, node] of this.nodes) {
      const type = node.kind === 'module' ? '📦' : '⚙️';
      console.log(`${type} ${path.basename(file)}`);
      
      const deps = this.getDependencies(file);
      if (deps.length > 0) {
        console.log(`   ↓ depends on:`);
        for (const dep of deps) {
          console.log(`     └─ ${path.basename(dep)}`);
        }
      }
      
      const dependents = this.getDependents(file);
      if (dependents.length > 0) {
        console.log(`   ↑ used by:`);
        for (const dep of dependents) {
          console.log(`     └─ ${path.basename(dep)}`);
        }
      }
      
      console.log('');
    }
    
    console.log('==============================\n');
  }
}

export interface GraphStats {
  totalFiles: number;
  totalModules: number;
  totalGenerators: number;
  totalImports: number;
  averageDependencies: number;
  maxDependencies: number;
  maxDependents: number;
  hasCycles: boolean;
}