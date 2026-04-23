import { RuntimeError } from '../utils/errors';

export const JSONModule = {
  parse: (args: any[]) => {
    const [str] = args;
    if (typeof str !== 'string') {
      throw new RuntimeError('parse expects a string');
    }
    try {
      return JSON.parse(str);
    } catch (e: any) {
      throw new RuntimeError(`Invalid JSON: ${e.message}`);
    }
  },
  
  stringify: (args: any[]) => {
    const [obj] = args;
    return JSON.stringify(obj);
  },
  
  keys: (args: any[]) => {
    const [obj] = args;
    if (typeof obj !== 'object' || obj === null) {
      throw new RuntimeError('keys expects an object');
    }
    return Object.keys(obj);
  },
  
  values: (args: any[]) => {
    const [obj] = args;
    if (typeof obj !== 'object' || obj === null) {
      throw new RuntimeError('values expects an object');
    }
    return Object.values(obj);
  },
  
  entries: (args: any[]) => {
    const [obj] = args;
    if (typeof obj !== 'object' || obj === null) {
      throw new RuntimeError('entries expects an object');
    }
    return Object.entries(obj);
  },
  
  get: (args: any[]) => {
    const [obj, key, defaultValue] = args;
    if (typeof obj !== 'object' || obj === null) {
      throw new RuntimeError('get expects an object');
    }
    return key in obj ? obj[key] : defaultValue;
  },
  
  set: (args: any[]) => {
    const [obj, key, value] = args;
    if (typeof obj !== 'object' || obj === null) {
      throw new RuntimeError('set expects an object');
    }
    return { ...obj, [key]: value };
  }
};