// ui.js draws faces on a canvas. This stands in for one, so node can read the rest of what it says.
globalThis.document ||= { createElement: () => ({ getContext: () => new Proxy({}, { get: (t, k) => k === 'canvas' ? {} : /Gradient/.test(k) ? () => ({ addColorStop() {} }) : () => {}, set: () => true }), toDataURL: () => 'data:,' }) };
