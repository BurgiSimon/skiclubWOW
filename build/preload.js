// Lets the browser fetch files early that it would otherwise only discover after the CSS or JS ran.

/**
 * `files`: list of `{ test, attrs }` – `test` matches the built file name, `attrs` go on the
 * `<link rel="preload">`.
 */
export function preload(files) {
  return {
    name: 'skiclub:preload',
    apply: (_config, { command, isSsrBuild }) => command === 'build' && !isSsrBuild,
    transformIndexHtml: {
      order: 'post',
      handler(_html, { bundle }) {
        return files.map(({ test, attrs }) => {
          const file = Object.keys(bundle).find((name) => test.test(name))
          if (!file) throw new Error(`Preload: no built file matches ${test}`)
          return {
            tag: 'link',
            attrs: { rel: 'preload', href: `./${file}`, ...attrs, crossorigin: '' },
            injectTo: 'head',
          }
        })
      },
    },
  }
}
