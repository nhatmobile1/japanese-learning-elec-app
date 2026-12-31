/** Only the parts of sax the dictionary build uses. */
declare module 'sax' {
  export interface SAXParser {
    ENTITIES: Record<string, string>;
    write(chunk: string): SAXParser;
    close(): SAXParser;
    onopentag: (tag: { name: string; attributes: Record<string, string> }) => void;
    onclosetag: (name: string) => void;
    ontext: (text: string) => void;
    ondoctype: (text: string) => void;
    oncomment: (text: string) => void;
    onerror: (err: Error) => void;
  }
  const sax: {
    parser(strict: boolean, opt?: { strictEntities?: boolean }): SAXParser;
  };
  export default sax;
}
