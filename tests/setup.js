// Minimal DOM stub so ActionRig can build its badge canvases under Node.
// Rendering is never performed in tests; only scene-graph state is compared.
const noop = new Proxy(function () {}, {
  get: () => noop,
  set: () => true,
  apply: () => noop,
});

globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => noop }),
};
