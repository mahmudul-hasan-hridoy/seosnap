import type { Robots } from "./index.js";

declare module "robots-parser" {
  function robotsParser(url: string, contents: string): Robots;
  export default robotsParser;
}
