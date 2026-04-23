import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';

export interface CacheEntry {
  hash: string;
  lastModified: number;
  dependencies: string[];
  outputHash: string;
  outputPath: string;
  sourceMapPath?: string;
  compiledAt: number;
}

export interface CacheMetadata {
  version: string;
  entries: Map<string, CacheEntry>;
  createdAt: number;
  lastUpdated: number;
}

export class CompileCache {
  private cacheDir: string;
  private metadata: CacheMetadata;
  private metadataPath: string;
  private enabled: boolean = true;

  constructor(cacheDir: string = '.xcss-cache') {
    this.cacheDir = cacheDir;
    this.metadataPath = path.join(cacheDir, 'cache.json');
    this.metadata = {
      version: '1.0.0',
      entries: new Map(),
      createdAt: Date.now(),
      lastUpdated: Date.now()
    };
  }

  /**
   * Initialize the cache directory
   */
  async initialize(): Promise<void> {
    try {
      // Create cache directory if it doesn't exist
      await fs.mkdir(this.cacheDir, { recursive: true });
      
      // Load existing metadata if available
      await this.loadMetadata();
    } catch (error) {
      console.warn(`Failed to initialize cache: ${error}`);
      this.enabled = false;
    }
  }

  /**
   * Load cache metadata from disk
   */
  private async loadMetadata(): Promise<void> {
    try {
      const data = await fs.readFile(this.metadataPath, 'utf-8');
      const parsed = JSON.parse(data);
      
      // Convert plain object back to Map
      this.metadata = {
        ...parsed,
        entries: new Map(Object.entries(parsed.entries || {}))
      };
    } catch (error) {
      // Metadata doesn't exist yet, start fresh
      this.metadata.entries = new Map();
    }
  }

  /**
   * Save cache metadata to disk
   */
  private async saveMetadata(): Promise<void> {
    if (!this.enabled) return;

    try {
      this.metadata.lastUpdated = Date.now();
      
      // Convert Map to plain object for JSON serialization
      const toSave = {
        ...this.metadata,
        entries: Object.fromEntries(this.metadata.entries)
      };
      
      await fs.writeFile(this.metadataPath, JSON.stringify(toSave, null, 2));
    } catch (error) {
      console.warn(`Failed to save cache metadata: ${error}`);
    }
  }

  /**
   * Calculate hash of file content
   */
  private async calculateFileHash(filePath: string): Promise<string> {
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      return crypto.createHash('md5').update(content).digest('hex');
    } catch (error) {
      return '';
    }
  }

  /**
   * Calculate hash of multiple files
   */
  private async calculateDependencyHash(dependencies: string[]): Promise<string> {
    const hash = crypto.createHash('md5');
    
    for (const dep of dependencies.sort()) {
      try {
        const content = await fs.readFile(dep, 'utf-8');
        hash.update(content);
      } catch (error) {
        // File doesn't exist, treat as empty
        hash.update('');
      }
    }
    
    return hash.digest('hex');
  }

  /**
   * Check if a file is valid in cache
   */
  async isValid(filePath: string): Promise<boolean> {
    if (!this.enabled) return false;

    try {
      const stats = await fs.stat(filePath);
      const entry = this.metadata.entries.get(filePath);

      if (!entry) return false;

      // Check if file has been modified
      if (entry.lastModified !== stats.mtimeMs) {
        return false;
      }

      // Check if dependencies are still valid
      if (entry.dependencies.length > 0) {
        const depHash = await this.calculateDependencyHash(entry.dependencies);
        if (depHash !== entry.hash) {
          return false;
        }
      }

      // Check if output file exists
      try {
        await fs.access(entry.outputPath);
      } catch {
        return false;
      }

      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get cached compilation result
   */
  async get(filePath: string): Promise<string | null> {
    if (!this.enabled) return null;

    const entry = this.metadata.entries.get(filePath);
    if (!entry) return null;

    try {
      // Verify output file exists
      await fs.access(entry.outputPath);
      
      // Read and return output
      return await fs.readFile(entry.outputPath, 'utf-8');
    } catch (error) {
      // Output file missing or corrupted
      this.metadata.entries.delete(filePath);
      await this.saveMetadata();
      return null;
    }
  }

  /**
   * Update cache with new compilation result
   */
  async update(
    filePath: string, 
    output: string, 
    dependencies: string[] = [],
    sourceMap?: string
  ): Promise<void> {
    if (!this.enabled) return;

    try {
      const stats = await fs.stat(filePath);
      const outputFileName = path.basename(filePath, '.xcss') + '.css';
      const outputPath = path.join(this.cacheDir, outputFileName);
      const sourceMapPath = sourceMap ? path.join(this.cacheDir, outputFileName + '.map') : undefined;

      // Calculate hashes
      const fileHash = await this.calculateFileHash(filePath);
      const depHash = await this.calculateDependencyHash(dependencies);
      const outputHash = crypto.createHash('md5').update(output).digest('hex');

      // Write output files
      await fs.writeFile(outputPath, output);
      
      if (sourceMap && sourceMapPath) {
        await fs.writeFile(sourceMapPath, sourceMap);
      }

      // Create cache entry
      const entry: CacheEntry = {
        hash: depHash || fileHash,
        lastModified: stats.mtimeMs,
        dependencies,
        outputHash,
        outputPath,
        sourceMapPath,
        compiledAt: Date.now()
      };

      this.metadata.entries.set(filePath, entry);
      await this.saveMetadata();

    } catch (error) {
      console.warn(`Failed to update cache for ${filePath}: ${error}`);
    }
  }

  /**
   * Invalidate cache entry for a file
   */
  async invalidate(filePath: string): Promise<void> {
    if (!this.enabled) return;

    const entry = this.metadata.entries.get(filePath);
    if (entry) {
      // Remove output files
      try {
        await fs.unlink(entry.outputPath);
        if (entry.sourceMapPath) {
          await fs.unlink(entry.sourceMapPath);
        }
      } catch (error) {
        // Ignore file deletion errors
      }

      this.metadata.entries.delete(filePath);
      await this.saveMetadata();
    }
  }

  /**
   * Clear entire cache
   */
  async clear(): Promise<void> {
    if (!this.enabled) return;

    try {
      // Remove all output files
      for (const [filePath, entry] of this.metadata.entries) {
        try {
          await fs.unlink(entry.outputPath);
          if (entry.sourceMapPath) {
            await fs.unlink(entry.sourceMapPath);
          }
        } catch (error) {
          // Ignore file deletion errors
        }
      }

      // Clear metadata
      this.metadata.entries.clear();
      this.metadata.lastUpdated = Date.now();
      
      await this.saveMetadata();
    } catch (error) {
      console.warn(`Failed to clear cache: ${error}`);
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    const entries = Array.from(this.metadata.entries.values());
    
    return {
      totalEntries: entries.length,
      totalSize: entries.reduce((sum, e) => sum + e.outputHash.length, 0),
      oldestEntry: entries.length > 0 
        ? Math.min(...entries.map(e => e.compiledAt))
        : 0,
      newestEntry: entries.length > 0
        ? Math.max(...entries.map(e => e.compiledAt))
        : 0,
      enabled: this.enabled,
      cacheDir: this.cacheDir
    };
  }

  /**
   * Get all files that depend on a given file
   */
  getDependents(filePath: string): string[] {
    const dependents: string[] = [];
    
    for (const [targetFile, entry] of this.metadata.entries) {
      if (entry.dependencies.includes(filePath)) {
        dependents.push(targetFile);
      }
    }
    
    return dependents;
  }

  /**
   * Check if cache is enabled
   */
  isEnabled(): boolean {
    return this.enabled;
  }

  /**
   * Enable/disable cache
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  /**
   * Get cache entry for a file
   */
  getEntry(filePath: string): CacheEntry | undefined {
    return this.metadata.entries.get(filePath);
  }

  /**
   * Get all cache entries
   */
  getAllEntries(): Map<string, CacheEntry> {
    return new Map(this.metadata.entries);
  }

  /**
   * Prune old cache entries
   */
  async prune(maxAge: number = 7 * 24 * 60 * 60 * 1000): Promise<number> { // Default 7 days
    const now = Date.now();
    let pruned = 0;

    for (const [filePath, entry] of this.metadata.entries) {
      if (now - entry.compiledAt > maxAge) {
        await this.invalidate(filePath);
        pruned++;
      }
    }

    return pruned;
  }

  /**
   * Verify cache integrity
   */
  async verify(): Promise<VerificationResult> {
    const issues: string[] = [];
    let validEntries = 0;
    let invalidEntries = 0;

    for (const [filePath, entry] of this.metadata.entries) {
      try {
        // Check if source file exists
        await fs.access(filePath);
        
        // Check if output file exists
        await fs.access(entry.outputPath);
        
        // Verify output hash
        const output = await fs.readFile(entry.outputPath, 'utf-8');
        const currentHash = crypto.createHash('md5').update(output).digest('hex');
        
        if (currentHash !== entry.outputHash) {
          issues.push(`Output hash mismatch for ${filePath}`);
          invalidEntries++;
        } else {
          validEntries++;
        }
      } catch (error) {
        issues.push(`Missing or corrupted files for ${filePath}: ${error}`);
        invalidEntries++;
      }
    }

    return {
      validEntries,
      invalidEntries,
      issues,
      totalEntries: this.metadata.entries.size
    };
  }
}

export interface CacheStats {
  totalEntries: number;
  totalSize: number;
  oldestEntry: number;
  newestEntry: number;
  enabled: boolean;
  cacheDir: string;
}

export interface VerificationResult {
  validEntries: number;
  invalidEntries: number;
  issues: string[];
  totalEntries: number;
}

// Utility function to create cache key from file path and dependencies
export function createCacheKey(filePath: string, dependencies: string[] = []): string {
  const hash = crypto.createHash('md5');
  hash.update(filePath);
  
  for (const dep of dependencies.sort()) {
    hash.update(dep);
  }
  
  return hash.digest('hex');
}

// Utility function to get cache file path
export function getCacheFilePath(cacheDir: string, filePath: string): string {
  const cacheKey = createCacheKey(filePath);
  return path.join(cacheDir, `${cacheKey}.css`);
}