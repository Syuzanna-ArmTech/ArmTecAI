import test from 'node:test';
import assert from 'node:assert/strict';
let demo;
try {
  demo = await import('../apps/web/src/lib/hero-demo.mjs');
} catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error;
}
const check = (name, fn) =>
  test(
    name,
    {
      skip:
        !demo && 'Install web dependencies (acorn) to verify demo interpreter',
    },
    fn,
  );
check('hero executes the actual initial code', () => {
  const result = demo.runHeroDemo(demo.INITIAL_DEMO_CODE);
  assert.equal(result.ok, true);
  assert.deepEqual(result.lines, ['[2, 3, 4]']);
});
check('editing arithmetic and input changes actual output', () => {
  const result = demo.runHeroDemo(
    demo.INITIAL_DEMO_CODE.replace('skill + 1', 'skill * 3').replace(
      '[1, 2, 3]',
      '[0, 4, -2]',
    ),
  );
  assert.deepEqual(result.lines, ['[0, 12, -6]']);
});
check('arrow block returns and filter work', () => {
  const result = demo.runHeroDemo(
    'const a = [1, 2, 3, 4]; console.log(a.filter(x => x > 2).map(x => { return x * 2; }));',
  );
  assert.deepEqual(result.lines, ['[6, 8]']);
});
check('syntax errors have an Armenian explanation and location', () => {
  const result = demo.runHeroDemo('const a = ;');
  assert.equal(result.ok, false);
  assert.equal(result.line, 1);
  assert.match(result.error, /Շարահյուսական/);
});
check('unknown variables and invalid arithmetic are errors', () => {
  for (const code of [
    'console.log(missing);',
    'console.log(1 / 0);',
    'console.log([1] + 1);',
  ])
    assert.equal(demo.runHeroDemo(code).ok, false);
});
check('host access and code generation cannot execute', () => {
  for (const code of [
    'fetch("https://example.com");',
    'window.location;',
    'document.cookie;',
    'localStorage.getItem("token");',
    'eval("1");',
    'new Function("return 1")();',
    'console.log([1].constructor);',
    'console.log(console.constructor("return window")());',
    'import("node:fs");',
    'process.exit();',
  ])
    assert.equal(demo.runHeroDemo(code).ok, false, code);
});
check('loops and assignments are rejected rather than executed', () => {
  for (const code of [
    'while(true){}',
    'for(;;){}',
    'const a = [1]; a[0] = 2;',
    'console.log = x => x;',
  ])
    assert.equal(demo.runHeroDemo(code).ok, false);
});
check('recursion and output are bounded', () => {
  assert.equal(
    demo.runHeroDemo('function f(x) { return f(x); } console.log(f(1));').ok,
    false,
  );
  assert.equal(demo.runHeroDemo('console.log(1);'.repeat(9)).ok, false);
  assert.equal(demo.runHeroDemo('console.log([1,2,3]);'.repeat(400)).ok, false);
});
check(
  'exponentially nested output fails before unbounded serialization',
  () => {
    const code =
      'const a=[1,2,3,4,5,6]; const b=[a,a,a,a,a,a]; const c=[b,b,b,b,b,b]; console.log([c,c,c,c,c,c]);';
    assert.equal(demo.runHeroDemo(code).ok, false);
  },
);
check('no fabricated output and state resets between runs', () => {
  assert.deepEqual(demo.runHeroDemo('const x=1;').lines, []);
  assert.equal(demo.runHeroDemo('console.log(x);').ok, false);
  assert.deepEqual(demo.runHeroDemo('console.log([].map(x => x+1));').lines, [
    '[]',
  ]);
});
