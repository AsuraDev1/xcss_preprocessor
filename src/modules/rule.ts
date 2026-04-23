export const RuleModule = {
  class: (args: any[]) => {
    const [name, properties] = args;
    return {
      type: 'rule',
      selector: `.${name}`,
      properties: Object.entries(properties).map(([k, v]) => ({ name: k, value: v })),
      nested: []
    };
  },
  
  id: (args: any[]) => {
    const [name, properties] = args;
    return {
      type: 'rule',
      selector: `#${name}`,
      properties: Object.entries(properties).map(([k, v]) => ({ name: k, value: v })),
      nested: []
    };
  },
  
  element: (args: any[]) => {
    const [name, properties] = args;
    return {
      type: 'rule',
      selector: name,
      properties: Object.entries(properties).map(([k, v]) => ({ name: k, value: v })),
      nested: []
    };
  },
  
  pseudo: (args: any[]) => {
    const [rule, pseudoClass, properties] = args;
    const nestedRule = {
      type: 'rule',
      selector: `&:${pseudoClass}`,
      properties: Object.entries(properties).map(([k, v]) => ({ name: k, value: v })),
      nested: []
    };
    
    return {
      ...rule,
      nested: [...rule.nested, nestedRule]
    };
  },
  
  media: (args: any[]) => {
    const [condition, ...rules] = args;
    return {
      type: 'media',
      condition,
      rules
    };
  },
  
  keyframes: (args: any[]) => {
    const [name, frames] = args;
    return {
      type: 'keyframes',
      name,
      frames
    };
  },
  
  extend: (args: any[]) => {
    const [rule, selector] = args;
    return {
      ...rule,
      selector: `${rule.selector}, ${selector}`
    };
  }
};