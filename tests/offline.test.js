const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const entrances = {
  'index.html': ['EarthGlobe', 'Orbit', 'Course', 'OrbitScene'],
  'design/index.html': [
    'EarthGlobe',
    'Orbit',
    'Topology',
    'Coverage',
    'Design',
    'DesignSession',
    'DesignReport',
    'DesignLessons',
    'DesignView',
    'createDesignResults',
    'Heatmap',
    'createAtlas',
    'setupGuide',
  ],
  'studio/index.html': [
    'EarthGlobe',
    'Orbit',
    'Topology',
    'satellite',
    'StudioPropagation',
    'StudioNetwork',
    'StudioSettings',
    'StudioViewer',
    'createStudioInspector',
    'StudioSeries',
    'StudioContact',
    'StudioReference',
    'StudioValidation',
    'StudioTimeline',
    'StudioExperiments',
  ],
};

function localFile(parent, ref) {
  const file = path.resolve(path.dirname(parent), ref.split(/[?#]/, 1)[0]);
  assert.ok(file.startsWith(root + path.sep) && fs.existsSync(file), ref);
  return file;
}
function checkStyles(file, visited) {
  if (visited.has(file)) return;
  visited.add(file);
  const css = fs.readFileSync(file, 'utf8');
  for (const [, ref] of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    if (ref.startsWith('data:')) continue;
    const dependency = localFile(file, ref);
    if (dependency.endsWith('.css')) checkStyles(dependency, visited);
  }
}
for (const [entry, globals] of Object.entries(entrances)) {
  test(entry + ' 离线依赖齐全，脚本按页面顺序加载', () => {
    const file = path.join(root, entry);
    const html = fs.readFileSync(file, 'utf8');
    const styles = new Set(),
      scripts = [];
    for (const [, tag, ref] of html.matchAll(
      /<(script|link|img)\b[^>]*?\b(?:src|href)="([^"]+)"/g,
    )) {
      const target = localFile(file, ref);
      if (tag === 'script') scripts.push(target);
      if (target.endsWith('.css')) checkStyles(target, styles);
    }
    assert.ok(styles.size);
    assert.equal(new Set(scripts).size, scripts.length);
    // Only the last script binds controls. Load every dependency in an isolated browser-like scope.
    const scope = vm.createContext({
      Image: class {},
      document: {
        createElement(tag) {
          assert.equal(tag, 'canvas');
          return { getContext: () => ({}) };
        },
      },
    });
    scope.window = scope;
    for (const [index, src] of scripts.entries()) {
      const script = new vm.Script(fs.readFileSync(src, 'utf8'), {
        filename: path.relative(root, src),
      });
      if (index < scripts.length - 1) script.runInContext(scope);
    }
    for (const name of globals) assert.ok(scope[name], entry + ' 缺少 ' + name);
    assert.ok(scope.EARTH_JPEG.startsWith('data:image/'));
  });
}
