/** The members of js-yaml that the import tool uses; the package ships no types. */
declare module 'js-yaml' {
  const yaml: {
    CORE_SCHEMA: unknown;
    load(text: string, options?: { schema?: unknown }): unknown;
  };
  export default yaml;
}
