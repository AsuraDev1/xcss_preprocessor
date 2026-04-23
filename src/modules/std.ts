/**
 * Standard Library Module
 * Provides core utilities for logging, debugging, type checking, and error handling
 */

// Result type for error handling
export interface Result<T = any, E = string> {
  success: boolean;
  value: T | null;
  error: E | null;
  ok<U>(cb: (value: T) => U): Result<U, E> | Result<T, E>;
  catch<U>(cb: (error: E) => U): Result<T, E> | U;
  finally(cb: () => void): Result<T, E>;
}

// Create a success result
function ok<T>(value: T): Result<T, never> {
  return {
    success: true,
    value,
    error: null,
    ok: function<U>(this: Result<T, never>, cb: (value: T) => U): Result<U, never> | Result<T, never> {
      if (this.success) {
        return ok(cb(this.value as T));
      }
      return this as any;
    },
    catch: function<U>(this: Result<T, never>, _cb: (error: never) => U): Result<T, never> | U {
      return this;
    },
    finally: function(this: Result<T, never>, cb: () => void): Result<T, never> {
      cb();
      return this;
    }
  };
}

// Create an error result
function err<E = string>(error: E): Result<never, E> {
  return {
    success: false,
    value: null,
    error,
    ok: function<U>(this: Result<never, E>, _cb: (value: never) => U): Result<never, E> {
      return this;
    },
    catch: function<U>(this: Result<never, E>, cb: (error: E) => U): U | Result<never, E> {
      return cb(this.error as E);
    },
    finally: function(this: Result<never, E>, cb: () => void): Result<never, E> {
      cb();
      return this;
    }
  };
}

export const StdModule = {
  // ==================== Console Output ====================
  
  /**
   * Print values to console (for debugging)
   */
  print: (args: any[]): void => {
    const [value, ...rest] = args;
    if (rest.length > 0) {
      console.log(value, ...rest);
    } else {
      console.log(value);
    }
  },

  /**
   * Print values with formatting (like printf)
   * Usage: printf("Hello {0}, today is {1}", name, day)
   */
  printf: (args: any[]): void => {
    const [format, ...values] = args;
    if (typeof format !== 'string') {
      throw new Error('printf first argument must be a format string');
    }
    
    let result = format;
    for (let i = 0; i < values.length; i++) {
      result = result.replace(new RegExp(`\\{${i}\\}`, 'g'), String(values[i]));
    }
    console.log(result);
  },

  /**
   * Print error messages
   */
  error: (args: any[]): void => {
    const [message, ...rest] = args;
    console.error('❌ ERROR:', message, ...rest);
  },

  /**
   * Print warning messages
   */
  warn: (args: any[]): void => {
    const [message, ...rest] = args;
    console.warn('⚠️ WARNING:', message, ...rest);
  },

  /**
   * Print info messages
   */
  info: (args: any[]): void => {
    const [message, ...rest] = args;
    console.info('ℹ️ INFO:', message, ...rest);
  },

  /**
   * Print debug information (only in development)
   */
  debug: (args: any[]): void => {
    if (process.env.NODE_ENV !== 'production') {
      const [value, ...rest] = args;
      console.debug('🐛 DEBUG:', value, ...rest);
    }
  },

  /**
   * Print a table of data
   */
  table: (args: any[]): void => {
    const [data] = args;
    console.table(data);
  },

  /**
   * Clear console
   */
  clear: (): void => {
    console.clear();
  },

  /**
   * Print with timestamp
   */
  log: (args: any[]): void => {
    const [message, ...rest] = args;
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}]`, message, ...rest);
  },

  // ==================== Type Checking ====================

  /**
   * Get the type of a value
   */
  typeOf: (args: any[]): string => {
    const [value] = args;
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (Array.isArray(value)) return 'list';
    if (value && typeof value === 'object') {
      if (value.unit) return 'unit';
      if (value.toString && value.toString().startsWith('#')) return 'color';
      if (value.constructor && value.constructor.name === 'Color') return 'color';
      return 'json';
    }
    return typeof value;
  },

  /**
   * Check if value is a number
   */
  isNumber: (args: any[]): boolean => {
    const [value] = args;
    return typeof value === 'number' && !isNaN(value);
  },

  /**
   * Check if value is an integer
   */
  isInt: (args: any[]): boolean => {
    const [value] = args;
    return Number.isInteger(value);
  },

  /**
   * Check if value is a float
   */
  isFloat: (args: any[]): boolean => {
    const [value] = args;
    return typeof value === 'number' && !Number.isInteger(value) && !isNaN(value);
  },

  /**
   * Check if value is a string
   */
  isString: (args: any[]): boolean => {
    const [value] = args;
    return typeof value === 'string';
  },

  /**
   * Check if value is a boolean
   */
  isBoolean: (args: any[]): boolean => {
    const [value] = args;
    return typeof value === 'boolean';
  },

  /**
   * Check if value is a list (array)
   */
  isList: (args: any[]): boolean => {
    const [value] = args;
    return Array.isArray(value);
  },

  /**
   * Check if value is a JSON object
   */
  isJSON: (args: any[]): boolean => {
    const [value] = args;
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  },

  /**
   * Check if value is a color
   */
  isColor: (args: any[]): boolean => {
    const [value] = args;
    if (typeof value === 'string') {
      // Simple hex color check
      return /^#([0-9A-F]{3}|[0-9A-F]{4}|[0-9A-F]{6}|[0-9A-F]{8})$/i.test(value);
    }
    if (value && typeof value === 'object') {
      return (value.toString && value.toString().startsWith('#')) || 
             (value.constructor && value.constructor.name === 'Color');
    }
    return false;
  },

  /**
   * Check if value is a unit (px, em, etc.)
   */
  isUnit: (args: any[]): boolean => {
    const [value] = args;
    return value && typeof value === 'object' && 'unit' in value && 'value' in value;
  },

  /**
   * Check if value is null or undefined
   */
  isNil: (args: any[]): boolean => {
    const [value] = args;
    return value === null || value === undefined;
  },

  /**
   * Check if value is a function
   */
  isFunction: (args: any[]): boolean => {
    const [value] = args;
    return typeof value === 'function';
  },

  /**
   * Check if value exists (not null or undefined)
   */
  exists: (args: any[]): boolean => {
    const [value] = args;
    return value !== null && value !== undefined;
  },

  // ==================== Error Handling ====================

  /**
   * Try to execute a function and return a Result object
   */
  try: (args: any[]): Result => {
    const [fn, ...fnArgs] = args;
    if (typeof fn !== 'function') {
      throw new Error('try expects a function');
    }

    try {
      const result = fn(...fnArgs);
      return ok(result);
    } catch (error) {
      return err(error instanceof Error ? error.message : String(error));
    }
  },

  /**
   * Assert a condition is true, throw error if false
   */
  assert: (args: any[]): boolean => {
    const [condition, message = 'Assertion failed'] = args;
    if (!condition) {
      throw new Error(message);
    }
    return true;
  },

  /**
   * Create a Result object (success)
   */
  ok: (args: any[]): Result => {
    const [value] = args;
    return ok(value);
  },

  /**
   * Create a Result object (error)
   */
  err: (args: any[]): Result => {
    const [error] = args;
    return err(error);
  },

  /**
   * Throw an error
   */
  throw: (args: any[]): never => {
    const [message] = args;
    throw new Error(message);
  },

  // ==================== Utility Functions ====================

  /**
   * Identity function - returns the argument
   */
  identity: (args: any[]): any => {
    const [value] = args;
    return value;
  },

  /**
   * Constant function - returns a function that always returns the given value
   */
  constant: (args: any[]): Function => {
    const [value] = args;
    return () => value;
  },

  /**
   * No operation - does nothing
   */
  noop: (): void => {
    // Does nothing
  },

  /**
   * Get current timestamp (milliseconds)
   */
  now: (): number => {
    return Date.now();
  },

  /**
   * Get current timestamp in seconds
   */
  nowSeconds: (): number => {
    return Math.floor(Date.now() / 1000);
  },

  /**
   * Format a timestamp
   */
  formatTime: (args: any[]): string => {
    const [timestamp = Date.now(), format = 'iso'] = args;
    const date = new Date(timestamp);
    
    switch (format) {
      case 'iso':
        return date.toISOString();
      case 'locale':
        return date.toLocaleString();
      case 'date':
        return date.toLocaleDateString();
      case 'time':
        return date.toLocaleTimeString();
      case 'utc':
        return date.toUTCString();
      default:
        return date.toString();
    }
  },

  /**
   * Sleep/delay for specified milliseconds
   */
  sleep: async (args: any[]): Promise<void> => {
    const [ms = 0] = args;
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  /**
   * Get environment variable
   */
  env: (args: any[]): string | undefined => {
    const [name, defaultValue] = args;
    return process.env[name] || defaultValue;
  },

  /**
   * Get all environment variables
   */
  envAll: (): NodeJS.ProcessEnv => {
    return process.env;
  },

  /**
   * Get current working directory
   */
  cwd: (): string => {
    return process.cwd();
  },

  /**
   * Get platform
   */
  platform: (): string => {
    return process.platform;
  },

  /**
   * Get CPU architecture
   */
  arch: (): string => {
    return process.arch;
  },

  /**
   * Get Node.js version
   */
  nodeVersion: (): string => {
    return process.version;
  },

  /**
   * Get memory usage
   */
  memoryUsage: (): NodeJS.MemoryUsage => {
    return process.memoryUsage();
  },

  /**
   * Get uptime in seconds
   */
  uptime: (): number => {
    return process.uptime();
  },

  /**
   * Exit the process
   */
  exit: (args: any[]): never => {
    const [code = 0] = args;
    process.exit(code);
  },

  // ==================== Comparison Utilities ====================

  /**
   * Compare two values
   */
  compare: (args: any[]): number => {
    const [a, b] = args;
    if (a === b) return 0;
    if (a < b) return -1;
    return 1;
  },

  /**
   * Get the minimum of two values
   */
  min: (args: any[]): any => {
    const [a, b] = args;
    return a < b ? a : b;
  },

  /**
   * Get the maximum of two values
   */
  max: (args: any[]): any => {
    const [a, b] = args;
    return a > b ? a : b;
  },

  /**
   * Clamp a value between min and max
   */
  clamp: (args: any[]): any => {
    const [value, min, max] = args;
    if (value < min) return min;
    if (value > max) return max;
    return value;
  },

  /**
   * Check if value is between min and max (inclusive)
   */
  between: (args: any[]): boolean => {
    const [value, min, max] = args;
    return value >= min && value <= max;
  },

  /**
   * Check if value is approximately equal to another
   */
  approx: (args: any[]): boolean => {
    const [a, b, epsilon = 0.000001] = args;
    return Math.abs(a - b) < epsilon;
  },

  // ==================== Value Transformation ====================

  /**
   * Convert value to string
   */
  toString: (args: any[]): string => {
    const [value] = args;
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'object') {
      if (value.toString && typeof value.toString === 'function') {
        return value.toString();
      }
      return JSON.stringify(value);
    }
    return String(value);
  },

  /**
   * Convert value to number
   */
  toNumber: (args: any[]): number => {
    const [value, defaultValue = 0] = args;
    const num = Number(value);
    return isNaN(num) ? defaultValue : num;
  },

  /**
   * Convert value to boolean
   */
  toBoolean: (args: any[]): boolean => {
    const [value] = args;
    return Boolean(value);
  },

  /**
   * Convert value to integer
   */
  toInt: (args: any[]): number => {
    const [value, defaultValue = 0] = args;
    const int = parseInt(String(value), 10);
    return isNaN(int) ? defaultValue : int;
  },

  /**
   * Convert value to float
   */
  toFloat: (args: any[]): number => {
    const [value, defaultValue = 0] = args;
    const float = parseFloat(String(value));
    return isNaN(float) ? defaultValue : float;
  },

  /**
   * Parse JSON string
   */
  parseJSON: (args: any[]): any => {
    const [str, defaultValue = null] = args;
    try {
      return JSON.parse(str);
    } catch {
      return defaultValue;
    }
  },

  /**
   * Stringify JSON
   */
  stringifyJSON: (args: any[]): string => {
    const [value, pretty = false] = args;
    return pretty ? JSON.stringify(value, null, 2) : JSON.stringify(value);
  },

  // ==================== Object Utilities ====================

  /**
   * Get keys of an object
   */
  keys: (args: any[]): string[] => {
    const [obj] = args;
    if (obj && typeof obj === 'object') {
      return Object.keys(obj);
    }
    return [];
  },

  /**
   * Get values of an object
   */
  values: (args: any[]): any[] => {
    const [obj] = args;
    if (obj && typeof obj === 'object') {
      return Object.values(obj);
    }
    return [];
  },

  /**
   * Get entries of an object
   */
  entries: (args: any[]): [string, any][] => {
    const [obj] = args;
    if (obj && typeof obj === 'object') {
      return Object.entries(obj);
    }
    return [];
  },

  /**
   * Check if object has property
   */
  has: (args: any[]): boolean => {
    const [obj, prop] = args;
    return obj && typeof obj === 'object' && prop in obj;
  },

  /**
   * Get property safely
   */
  get: (args: any[]): any => {
    const [obj, path, defaultValue] = args;
    if (!obj || typeof obj !== 'object') return defaultValue;
    
    const keys = String(path).split('.');
    let current = obj;
    
    for (const key of keys) {
      if (current === null || current === undefined || typeof current !== 'object') {
        return defaultValue;
      }
      current = current[key];
      if (current === undefined) return defaultValue;
    }
    
    return current;
  },

  /**
   * Set property safely
   */
  set: (args: any[]): any => {
    const [obj, path, value] = args;
    if (!obj || typeof obj !== 'object') return obj;
    
    const keys = String(path).split('.');
    const lastKey = keys.pop()!;
    let current = obj;
    
    for (const key of keys) {
      if (!current[key] || typeof current[key] !== 'object') {
        current[key] = {};
      }
      current = current[key];
    }
    
    current[lastKey] = value;
    return obj;
  },

  /**
   * Merge objects
   */
  merge: (args: any[]): any => {
    const [target, ...sources] = args;
    return Object.assign({}, target, ...sources);
  },

  /**
   * Deep clone an object
   */
  clone: (args: any[]): any => {
    const [obj] = args;
    return JSON.parse(JSON.stringify(obj));
  },

  // ==================== Random Utilities ====================

  /**
   * Generate random number between min and max
   */
  random: (args: any[]): number => {
    const [min = 0, max = 1] = args;
    return Math.random() * (max - min) + min;
  },

  /**
   * Generate random integer between min and max (inclusive)
   */
  randomInt: (args: any[]): number => {
    const [min, max] = args;
    const minCeil = Math.ceil(min);
    const maxFloor = Math.floor(max);
    return Math.floor(Math.random() * (maxFloor - minCeil + 1)) + minCeil;
  },

  /**
   * Generate random boolean
   */
  randomBool: (): boolean => {
    return Math.random() < 0.5;
  },

  /**
   * Generate random string
   */
  randomString: (args: any[]): string => {
    const [length = 8, charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'] = args;
    let result = '';
    for (let i = 0; i < length; i++) {
      result += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    return result;
  },

  /**
   * Generate random UUID v4
   */
  randomUUID: (): string => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  },

  /**
   * Generate random color
   */
  randomColor: (): string => {
    const letters = '0123456789ABCDEF';
    let color = '#';
    for (let i = 0; i < 6; i++) {
      color += letters[Math.floor(Math.random() * 16)];
    }
    return color;
  },

  /**
   * Pick random item from array
   */
  randomPick: (args: any[]): any => {
    const [array] = args;
    if (!Array.isArray(array) || array.length === 0) return undefined;
    return array[Math.floor(Math.random() * array.length)];
  },

  /**
   * Shuffle array
   */
  shuffle: (args: any[]): any[] => {
    const [array] = args;
    if (!Array.isArray(array)) return [];
    
    const result = [...array];
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  },

  // ==================== Timing and Performance ====================

  /**
   * Measure execution time of a function
   */
  measure: (args: any[]): any => {
    const [fn, ...fnArgs] = args;
    if (typeof fn !== 'function') {
      throw new Error('measure expects a function');
    }

    const start = process.hrtime();
    const result = fn(...fnArgs);
    const [seconds, nanoseconds] = process.hrtime(start);
    const milliseconds = seconds * 1000 + nanoseconds / 1000000;

    return {
      result,
      time: milliseconds,
      timeFormatted: `${milliseconds.toFixed(2)}ms`
    };
  },

  /**
   * Start a timer
   */
  timerStart: (args: any[]): number => {
    const [name = 'default'] = args;
    const timers = StdModule._timers || (StdModule._timers = {});
    timers[name] = process.hrtime();
    return Date.now();
  },

  /**
   * End a timer and get elapsed time
   */
  timerEnd: (args: any[]): number => {
    const [name = 'default'] = args;
    const timers = StdModule._timers || {};
    const start = timers[name];
    if (!start) return 0;
    
    const [seconds, nanoseconds] = process.hrtime(start);
    return seconds * 1000 + nanoseconds / 1000000;
  },

  // Internal timer storage
  _timers: {} as Record<string, [number, number]>,

  // ==================== Functional Programming ====================

  /**
   * Compose functions from right to left
   */
  compose: (args: any[]): Function => {
    const fns = args;
    return (x: any) => fns.reduceRight((acc, fn) => fn(acc), x);
  },

  /**
   * Pipe functions from left to right
   */
  pipe: (args: any[]): Function => {
    const fns = args;
    return (x: any) => fns.reduce((acc, fn) => fn(acc), x);
  },

  /**
   * Curry a function
   */
  curry: (args: any[]): Function => {
    const [fn] = args;
    return function curried(...args: any[]) {
      if (args.length >= fn.length) {
        return fn(...args);
      }
      return (...more: any[]) => curried(...args, ...more);
    };
  },

  /**
   * Memoize a function
   */
  memoize: (args: any[]): Function => {
    const [fn] = args;
    const cache = new Map();
    
    return (...args: any[]) => {
      const key = JSON.stringify(args);
      if (cache.has(key)) {
        return cache.get(key);
      }
      const result = fn(...args);
      cache.set(key, result);
      return result;
    };
  },

  /**
   * Once - ensure a function is only called once
   */
  once: (args: any[]): Function => {
    const [fn] = args;
    let called = false;
    let result: any;
    
    return (...args: any[]) => {
      if (!called) {
        called = true;
        result = fn(...args);
      }
      return result;
    };
  },

  /**
   * Debounce a function
   */
  debounce: (args: any[]): Function => {
    const [fn, wait = 100] = args;
    let timeout: NodeJS.Timeout;
    
    return (...args: any[]) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => fn(...args), wait);
    };
  },

  /**
   * Throttle a function
   */
  throttle: (args: any[]): Function => {
    const [fn, limit = 100] = args;
    let inThrottle: boolean;
    
    return (...args: any[]) => {
      if (!inThrottle) {
        fn(...args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  },

  // ==================== Validation ====================

  /**
   * Check if value matches a pattern
   */
  matches: (args: any[]): boolean => {
    const [value, pattern] = args;
    if (pattern instanceof RegExp) {
      return pattern.test(String(value));
    }
    if (typeof pattern === 'function') {
      return pattern(value);
    }
    return value === pattern;
  },

  /**
   * Validate an object against a schema
   */
  validate: (args: any[]): { valid: boolean; errors: string[] } => {
    const [obj, schema] = args;
    const errors: string[] = [];

    for (const [key, validator] of Object.entries(schema)) {
      if (!(key in obj)) {
        errors.push(`Missing required field: ${key}`);
        continue;
      }

      const value = (obj as any)[key];
      if (typeof validator === 'function') {
        if (!validator(value)) {
          errors.push(`Invalid value for field: ${key}`);
        }
      } else if (validator !== typeof value) {
        errors.push(`Field ${key} should be of type ${validator}`);
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  },

  /**
   * Check if string matches email pattern
   */
  isEmail: (args: any[]): boolean => {
    const [str] = args;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(str);
  },

  /**
   * Check if string matches URL pattern
   */
  isURL: (args: any[]): boolean => {
    const [str] = args;
    try {
      new URL(str);
      return true;
    } catch {
      return false;
    }
  },

  /**
   * Check if string is a valid hex color
   */
  isHexColor: (args: any[]): boolean => {
    const [str] = args;
    return /^#([0-9A-F]{3}|[0-9A-F]{4}|[0-9A-F]{6}|[0-9A-F]{8})$/i.test(str);
  },

  // ==================== Math Utilities ====================

  /**
   * Sum of numbers
   */
  sum: (args: any[]): number => {
    const numbers = args.flat();
    return numbers.reduce((a, b) => a + b, 0);
  },

  /**
   * Average of numbers
   */
  avg: (args: any[]): number => {
    const numbers = args.flat();
    if (numbers.length === 0) return 0;
    return numbers.reduce((a, b) => a + b, 0) / numbers.length;
  },

  /**
   * Median of numbers
   */
  median: (args: any[]): number => {
    const numbers = args.flat().sort((a, b) => a - b);
    const mid = Math.floor(numbers.length / 2);
    return numbers.length % 2 === 0 
      ? (numbers[mid - 1] + numbers[mid]) / 2 
      : numbers[mid];
  },

  /**
   * Mode of numbers
   */
  mode: (args: any[]): number[] => {
    const numbers = args.flat();
    const counts = new Map<number, number>();
    let maxCount = 0;
    
    for (const num of numbers) {
      const count = (counts.get(num) || 0) + 1;
      counts.set(num, count);
      maxCount = Math.max(maxCount, count);
    }
    
    return Array.from(counts.entries())
      .filter(([_, count]) => count === maxCount)
      .map(([num]) => num);
  },

  /**
   * Range of numbers
   */
  range: (args: any[]): number[] => {
    const [start, end, step = 1] = args;
    const result: number[] = [];
    for (let i = start; i <= end; i += step) {
      result.push(i);
    }
    return result;
  },

  /**
   * Factorial
   */
  factorial: (args: any[]): number => {
    const [n] = args;
    if (n < 0) return NaN;
    if (n <= 1) return 1;
    return n * StdModule.factorial([n - 1]);
  },

  /**
   * Fibonacci
   */
  fibonacci: (args: any[]): number => {
    const [n] = args;
    if (n <= 0) return 0;
    if (n === 1) return 1;
    return StdModule.fibonacci([n - 1]) + StdModule.fibonacci([n - 2]);
  },

  /**
   * Is prime?
   */
  isPrime: (args: any[]): boolean => {
    const [n] = args;
    if (n <= 1) return false;
    if (n <= 3) return true;
    if (n % 2 === 0 || n % 3 === 0) return false;
    
    for (let i = 5; i * i <= n; i += 6) {
      if (n % i === 0 || n % (i + 2) === 0) return false;
    }
    return true;
  },

  /**
   * GCD (Greatest Common Divisor)
   */
  gcd: (args: any[]): number => {
    const [a, b] = args;
    if (b === 0) return Math.abs(a);
    return StdModule.gcd([b, a % b]);
  },

  /**
   * LCM (Least Common Multiple)
   */
  lcm: (args: any[]): number => {
    const [a, b] = args;
    if (a === 0 || b === 0) return 0;
    return Math.abs(a * b) / StdModule.gcd([a, b]);
  }
};