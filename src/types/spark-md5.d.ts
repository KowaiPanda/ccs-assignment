declare module "spark-md5" {
  export default class SparkMD5 {
    constructor();
    append(str: string): void;
    end(raw?: boolean): string;
    reset(): void;
    static hash(str: string, raw?: boolean): string;
    static ArrayBuffer: {
      new (): {
        append(buf: ArrayBuffer | ArrayBufferView): void;
        end(raw?: boolean): string;
        reset(): void;
      };
      hash(buf: ArrayBuffer | ArrayBufferView, raw?: boolean): string;
    };
  }
}


