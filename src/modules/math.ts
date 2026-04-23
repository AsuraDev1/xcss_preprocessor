import { RuntimeError } from '../utils/errors';

export const MathModule = {
  sqrt: (args: any[]) => {
    const [n] = args;
    if (typeof n !== 'number') {
      throw new RuntimeError('sqrt expects a number');
    }
    if (n < 0) {
      throw new RuntimeError('Cannot calculate square root of negative number');
    }
    return Math.sqrt(n);
  },
  
  pow: (args: any[]) => {
    const [base, exp] = args;
    if (typeof base !== 'number' || typeof exp !== 'number') {
      throw new RuntimeError('pow expects two numbers');
    }
    return Math.pow(base, exp);
  },
  
  round: (args: any[]) => {
    const [n] = args;
    if (typeof n !== 'number') {
      throw new RuntimeError('round expects a number');
    }
    return Math.round(n);
  },
  
  floor: (args: any[]) => {
    const [n] = args;
    if (typeof n !== 'number') {
      throw new RuntimeError('floor expects a number');
    }
    return Math.floor(n);
  },
  
  ceil: (args: any[]) => {
    const [n] = args;
    if (typeof n !== 'number') {
      throw new RuntimeError('ceil expects a number');
    }
    return Math.ceil(n);
  },
  
  min: (args: any[]) => {
    if (args.some(a => typeof a !== 'number')) {
      throw new RuntimeError('min expects numbers');
    }
    return Math.min(...args);
  },
  
  max: (args: any[]) => {
    if (args.some(a => typeof a !== 'number')) {
      throw new RuntimeError('max expects numbers');
    }
    return Math.max(...args);
  },
  
  abs: (args: any[]) => {
    const [n] = args;
    if (typeof n !== 'number') {
      throw new RuntimeError('abs expects a number');
    }
    return Math.abs(n);
  },
  
  random: (args: any[]) => {
    const [min = 0, max = 1] = args;
    if (typeof min !== 'number' || typeof max !== 'number') {
      throw new RuntimeError('random expects numbers');
    }
    return Math.random() * (max - min) + min;
  }
};
