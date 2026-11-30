/** Regenerating a local collection must not interrupt someone using the studio. */
export function localKitPreviewPlugin() {
  return {
    name: 'local-partner-kit-preview',
    apply: 'serve',
    handleHotUpdate({file, modules, server}) {
      if (!/\/examples\/partner-(kit|guide-covers)\//.test(file.replaceAll('\\', '/'))) return;
      // A deliberate reload gets the latest source. Do not push 18 reloads to
      // open tabs while the generator writes each collection and its preview.
      for (const module of modules) server.moduleGraph.invalidateModule(module);
      return [];
    },
  };
}
