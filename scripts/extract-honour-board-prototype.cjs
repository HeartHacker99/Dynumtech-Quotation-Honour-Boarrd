const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = process.cwd();
const files = [
  path.join(root, 'public/assets/newEditor/templates.js'),
  path.join(root, 'public/assets/newEditor/templates-traditional.js'),
  path.join(root, 'public/assets/newEditor/templates-budget.js'),
  path.join(root, 'public/assets/newEditor/templates-glass.js'),
];

const sandbox = {
  window: {},
  console,
  setTimeout,
  clearTimeout,
  encodeURIComponent,
  Math,
  Array,
  Object,
  String,
  Number,
  Boolean,
  JSON,
};

vm.createContext(sandbox);

for (const file of files) {
  const source = fs.readFileSync(file, 'utf8');
  vm.runInContext(source, sandbox, { filename: file });
}

const config = sandbox.window.HONOUR_BOARD_PDF_CONFIG || { boardTypes: {} };
const templates = Array.isArray(sandbox.window.EDITOR_TEMPLATES) ? sandbox.window.EDITOR_TEMPLATES : [];

const payload = {
  boardTypes: config.boardTypes || {},
  templates: templates.map((template) => {
    const boardType = config.boardTypes?.[template.boardTypeKey] || {};
    const style = boardType.styles?.[template.boardStyleKey] || {};

    return {
      id: template.id,
      name: `${boardType.name || template.boardTypeKey} - ${style.name || template.name}`,
      description: style.title || template.description || '',
      board_type_key: template.boardTypeKey,
      board_style_key: template.boardStyleKey,
      default_finish_key: template.defaultFinishKey || '',
      thumbnail_data: template.thumbnail || null,
      // Starter templates are generated at runtime from board/style metadata.
      // We deliberately do not serialize getCanvasJSON() into the seeder payload.
      template_payload: null,
      pricing_data: {
        included: boardType.included || [],
        extras: boardType.extras || {},
        finishes: boardType.finishes || {},
        sizes: style.sizes || {},
        sizes_by_finish: style.sizesByFinish || {},
        default_size: style.defaultSize || '',
        starting_price: template.startingPrice ?? null,
      },
    };
  }),
};

process.stdout.write(JSON.stringify(payload));
