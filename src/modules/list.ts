import { RuntimeError } from '../utils/errors';

export const ListModule = {
  length: (args: any[]) => {
    const [list] = args;
    if (!Array.isArray(list)) {
      throw new RuntimeError('length expects a list');
    }
    return list.length;
  },
  
  push: (args: any[]) => {
    const [list, ...items] = args;
    if (!Array.isArray(list)) {
      throw new RuntimeError('push expects a list');
    }
    return [...list, ...items];
  },
  
  pop: (args: any[]) => {
    const [list] = args;
    if (!Array.isArray(list)) {
      throw new RuntimeError('pop expects a list');
    }
    return list.slice(0, -1);
  },
  
  shift: (args: any[]) => {
    const [list] = args;
    if (!Array.isArray(list)) {
      throw new RuntimeError('shift expects a list');
    }
    return list.slice(1);
  },
  
  unshift: (args: any[]) => {
    const [list, ...items] = args;
    if (!Array.isArray(list)) {
      throw new RuntimeError('unshift expects a list');
    }
    return [...items, ...list];
  },
  
  slice: (args: any[]) => {
    const [list, start, end] = args;
    if (!Array.isArray(list)) {
      throw new RuntimeError('slice expects a list');
    }
    return list.slice(start, end);
  },
  
  concat: (args: any[]) => {
    const [list1, list2] = args;
    if (!Array.isArray(list1) || !Array.isArray(list2)) {
      throw new RuntimeError('concat expects two lists');
    }
    return [...list1, ...list2];
  },
  
  join: (args: any[]) => {
    const [list, separator = ','] = args;
    if (!Array.isArray(list)) {
      throw new RuntimeError('join expects a list');
    }
    return list.join(separator);
  },
  
  map: (args: any[]) => {
    const [list, fn] = args;
    if (!Array.isArray(list)) {
      throw new RuntimeError('map expects a list');
    }
    if (typeof fn !== 'function') {
      throw new RuntimeError('map expects a function');
    }
    return list.map(fn);
  },
  
  filter: (args: any[]) => {
    const [list, fn] = args;
    if (!Array.isArray(list)) {
      throw new RuntimeError('filter expects a list');
    }
    if (typeof fn !== 'function') {
      throw new RuntimeError('filter expects a function');
    }
    return list.filter(fn);
  },
  
  reduce: (args: any[]) => {
    const [list, fn, initial] = args;
    if (!Array.isArray(list)) {
      throw new RuntimeError('reduce expects a list');
    }
    if (typeof fn !== 'function') {
      throw new RuntimeError('reduce expects a function');
    }
    return list.reduce(fn, initial);
  },
  
  at: (args: any[]) => {
    const [list, index] = args;
    if (!Array.isArray(list)) {
      throw new RuntimeError('at expects a list');
    }
    if (typeof index !== 'number') {
      throw new RuntimeError('at expects a number');
    }
    return list[index];
  }
};