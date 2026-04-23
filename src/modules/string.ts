import { RuntimeError } from '../utils/errors';

export const StringModule = {
  length: (args: any[]) => {
    const [str] = args;
    if (typeof str !== 'string') {
      throw new RuntimeError('length expects a string');
    }
    return str.length;
  },
  
  toUpperCase: (args: any[]) => {
    const [str] = args;
    if (typeof str !== 'string') {
      throw new RuntimeError('toUpperCase expects a string');
    }
    return str.toUpperCase();
  },
  
  toLowerCase: (args: any[]) => {
    const [str] = args;
    if (typeof str !== 'string') {
      throw new RuntimeError('toLowerCase expects a string');
    }
    return str.toLowerCase();
  },
  
  trim: (args: any[]) => {
    const [str] = args;
    if (typeof str !== 'string') {
      throw new RuntimeError('trim expects a string');
    }
    return str.trim();
  },
  
  replace: (args: any[]) => {
    const [str, search, replacement] = args;
    if (typeof str !== 'string') {
      throw new RuntimeError('replace expects a string');
    }
    return str.replace(new RegExp(search, 'g'), replacement);
  },
  
  split: (args: any[]) => {
    const [str, separator] = args;
    if (typeof str !== 'string') {
      throw new RuntimeError('split expects a string');
    }
    return str.split(separator);
  },
  
  substring: (args: any[]) => {
    const [str, start, end] = args;
    if (typeof str !== 'string') {
      throw new RuntimeError('substring expects a string');
    }
    return str.substring(start, end);
  },
  
  startsWith: (args: any[]) => {
    const [str, search] = args;
    if (typeof str !== 'string') {
      throw new RuntimeError('startsWith expects a string');
    }
    return str.startsWith(search);
  },
  
  endsWith: (args: any[]) => {
    const [str, search] = args;
    if (typeof str !== 'string') {
      throw new RuntimeError('endsWith expects a string');
    }
    return str.endsWith(search);
  },
  
  includes: (args: any[]) => {
    const [str, search] = args;
    if (typeof str !== 'string') {
      throw new RuntimeError('includes expects a string');
    }
    return str.includes(search);
  },
  
  concat: (args: any[]) => {
    return args.join('');
  }
};
