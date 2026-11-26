import { parse } from 'acorn';

export const INITIAL_DEMO_CODE = `function buildFuture(skills) {
  const progress = skills.map(skill => skill + 1);
  return progress;
}

console.log(buildFuture([1, 2, 3]));`;

// A bounded JavaScript SUBSET interpreter, not eval/Function/iframe execution.
// Source text never becomes executable browser code and gets no browser objects.
const supported = new Set([
  'Program',
  'BlockStatement',
  'VariableDeclaration',
  'VariableDeclarator',
  'FunctionDeclaration',
  'ExpressionStatement',
  'ReturnStatement',
  'EmptyStatement',
  'Literal',
  'ArrayExpression',
  'Identifier',
  'BinaryExpression',
  'UnaryExpression',
  'ArrowFunctionExpression',
  'CallExpression',
  'MemberExpression',
]);
const binary = new Set([
  '+',
  '-',
  '*',
  '/',
  '%',
  '>',
  '<',
  '>=',
  '<=',
  '===',
  '!==',
]);
const callable = Symbol('demo-function');
class DemoError extends Error {
  constructor(message, node) {
    super(message);
    this.line = node?.loc?.start.line;
  }
}
export function runHeroDemo(code) {
  try {
    if (typeof code !== 'string' || code.length > 5000)
      throw new DemoError('Կոդը պետք է պարունակի առավելագույնը 5000 նիշ։');
    let tree;
    try {
      tree = parse(code, { ecmaVersion: 2022, locations: true });
    } catch (error) {
      throw new DemoError(
        'Շարահյուսական սխալ․ ստուգեք փակագծերը և արտահայտությունը։',
        { loc: error.loc ? { start: error.loc } : undefined },
      );
    }
    let nodes = 0;
    function validate(node, depth = 0) {
      if (!node) throw new DemoError('Դատարկ տարրերը չեն աջակցվում։');
      if (++nodes > 1000 || depth > 32)
        throw new DemoError('Օրինակը չափազանց բարդ է։ Պարզեցրեք կոդը։', node);
      if (
        !supported.has(node.type) ||
        node.async ||
        node.generator ||
        node.optional ||
        node.computed ||
        (node.type === 'BinaryExpression' && !binary.has(node.operator)) ||
        (node.type === 'UnaryExpression' &&
          !['+', '-', '!'].includes(node.operator))
      )
        throw new DemoError(
          'Այս անվտանգ ցուցադրությունում հասանելի են ֆունկցիաներ, զանգվածներ, map(), filter() և թվաբանական գործողություններ։',
          node,
        );
      if (
        node.type === 'Literal' &&
        (node.regex ||
          node.bigint ||
          (typeof node.value === 'string' && node.value.length > 1000))
      )
        throw new DemoError('Այս արժեքը չի աջակցվում ցուցադրությունում։', node);
      for (const [key, value] of Object.entries(node)) {
        if (key === 'loc') continue;
        if (Array.isArray(value))
          for (const child of value) validate(child, depth + 1);
        else if (value && typeof value === 'object' && 'type' in value)
          validate(value, depth + 1);
      }
    }
    validate(tree);
    let steps = 0,
      calls = 0;
    const output = [];
    const root = { values: new Map(), parent: null };
    const fail = (message, node) => {
      throw new DemoError(message, node);
    };
    const tick = (node) => {
      if (++steps > 4000)
        fail('Գործողությունների սահմանը սպառվել է։ Պարզեցրեք օրինակը։', node);
    };
    function lookup(name, env, node) {
      for (let scope = env; scope; scope = scope.parent)
        if (scope.values.has(name)) return scope.values.get(name);
      return fail('Անհայտ փոփոխական՝ ' + name + '։', node);
    }
    function bounded(value, node) {
      if (typeof value === 'number' && !Number.isFinite(value))
        fail('Հաշվարկի արդյունքը վերջավոր թիվ չէ։ Ստուգեք բաժանարարը։', node);
      if (
        (typeof value === 'string' && value.length > 1000) ||
        (Array.isArray(value) && value.length > 128)
      )
        fail('Արդյունքի չափը գերազանցում է ցուցադրության սահմանը։', node);
      return value;
    }
    function render(value, state = { count: 0 }, depth = 0) {
      if (++state.count > 256 || depth > 12)
        throw new DemoError('Արտածումը չափազանց մեծ է։');
      if (Array.isArray(value))
        return (
          '[' + value.map((v) => render(v, state, depth + 1)).join(', ') + ']'
        );
      if (value?.[callable]) return '[ֆունկցիա]';
      return typeof value === 'string' ? JSON.stringify(value) : String(value);
    }
    function invoke(fn, args, node) {
      if (!fn?.[callable]) return fail('Կանչվող արժեքը ֆունկցիա չէ։', node);
      if (++calls > 20) fail('Ներդրված կանչերի սահմանը սպառվել է։', node);
      try {
        const env = { values: new Map(), parent: fn.env };
        fn.node.params.forEach((p, i) => {
          if (p.type !== 'Identifier')
            fail('Օգտագործեք պարզ պարամետրերի անուններ։', p);
          env.values.set(p.name, args[i]);
        });
        return fn.node.body.type === 'BlockStatement'
          ? statement(fn.node.body, env)?.value
          : expression(fn.node.body, env);
      } finally {
        calls--;
      }
    }
    function expression(node, env) {
      tick(node);
      switch (node.type) {
        case 'Literal':
          return bounded(node.value, node);
        case 'Identifier':
          return lookup(node.name, env, node);
        case 'ArrayExpression':
          return bounded(
            node.elements.map((n) => expression(n, env)),
            node,
          );
        case 'ArrowFunctionExpression':
          return { [callable]: true, node, env };
        case 'UnaryExpression': {
          const v = expression(node.argument, env);
          if (node.operator === '!') return !v;
          if (typeof v !== 'number')
            return fail('Թվային գործողությանը փոխանցեք թիվ։', node);
          return bounded(node.operator === '-' ? -v : v, node);
        }
        case 'BinaryExpression': {
          const a = expression(node.left, env),
            b = expression(node.right, env);
          if (node.operator === '===') return a === b;
          if (node.operator === '!==') return a !== b;
          if (
            node.operator === '+' &&
            typeof a === 'string' &&
            typeof b === 'string'
          )
            return bounded(a + b, node);
          if (typeof a !== 'number' || typeof b !== 'number')
            return fail('Այս գործողության համար օգտագործեք թվեր։', node);
          const operations = {
            '+': () => a + b,
            '-': () => a - b,
            '*': () => a * b,
            '/': () => a / b,
            '%': () => a % b,
            '>': () => a > b,
            '<': () => a < b,
            '>=': () => a >= b,
            '<=': () => a <= b,
          };
          return bounded(operations[node.operator](), node);
        }
        case 'MemberExpression': {
          const value = expression(node.object, env);
          if (
            node.property.name === 'length' &&
            (Array.isArray(value) || typeof value === 'string')
          )
            return value.length;
          return fail('Օբյեկտների կամ բրաուզերի հասանելիությունը փակ է։', node);
        }
        case 'CallExpression': {
          if (node.callee.type === 'MemberExpression') {
            const { object, property } = node.callee;
            if (
              object.type === 'Identifier' &&
              object.name === 'console' &&
              property.name === 'log'
            ) {
              const line = node.arguments
                .map((n) => render(expression(n, env)))
                .join(' ');
              if (output.length >= 8 || line.length > 1200)
                fail('Արտածման սահմանը սպառվել է։', node);
              output.push(line);
              return undefined;
            }
            const array = expression(object, env);
            if (
              !Array.isArray(array) ||
              !['map', 'filter'].includes(property.name) ||
              node.arguments.length !== 1
            )
              return fail(
                'Թույլատրված են միայն զանգվածի map() և filter() կանչերը։',
                node,
              );
            const fn = expression(node.arguments[0], env);
            return array[property.name]((value, index) =>
              invoke(fn, [value, index], node),
            );
          }
          return invoke(
            expression(node.callee, env),
            node.arguments.map((n) => expression(n, env)),
            node,
          );
        }
        default:
          return fail('Արտահայտությունը չի աջակցվում։', node);
      }
    }
    function statement(node, env) {
      tick(node);
      switch (node.type) {
        case 'Program':
        case 'BlockStatement': {
          const scope = { values: new Map(), parent: env };
          for (const child of node.body) {
            const result = statement(child, scope);
            if (result?.returned) return result;
          }
          return;
        }
        case 'FunctionDeclaration':
          env.values.set(node.id.name, { [callable]: true, node, env });
          return;
        case 'VariableDeclaration':
          for (const d of node.declarations) {
            if (d.id.type !== 'Identifier' || !d.init)
              return fail(
                'Օգտագործեք անվանված փոփոխական և սկզբնական արժեք։',
                d,
              );
            if (env.values.has(d.id.name))
              return fail('Փոփոխականն արդեն հայտարարված է։', d);
            env.values.set(d.id.name, expression(d.init, env));
          }
          return;
        case 'ExpressionStatement':
          expression(node.expression, env);
          return;
        case 'ReturnStatement':
          return {
            returned: true,
            value: node.argument ? expression(node.argument, env) : undefined,
          };
        case 'EmptyStatement':
          return;
        default:
          return fail('Հրամանը չի աջակցվում։', node);
      }
    }
    statement(tree, root);
    return { ok: true, lines: output, steps };
  } catch (error) {
    return {
      ok: false,
      lines: [],
      error:
        error instanceof DemoError
          ? error.message
          : 'Կոդը չհաջողվեց մշակել։ Պարզեցրեք օրինակը։',
      line: error instanceof DemoError ? error.line : undefined,
    };
  }
}
