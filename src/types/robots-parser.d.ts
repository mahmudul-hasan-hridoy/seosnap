// src/types/robots-parser.d.ts
declare module "robots-parser" {
  export interface Robots {
    isAllowed(url: string, ua?: string): boolean | undefined;
    isDisallowed(url: string, ua?: string): boolean | undefined;
    getCrawlDelay(ua?: string): number | undefined;
    getSitemaps(): string[];
  }

  function robotsParser(url: string, contents: string): Robots;
  export default robotsParser;
}
