declare module "pdf-parse" {
  type PDFParseResult = {
    text: string;
    numpages: number;
    info: Record<string, unknown> | null;
    metadata: Record<string, unknown> | null;
    version: string;
  };

  function pdfParse(
    data: Buffer,
    options?: {
      version?: string;
      max?: number;
      pagerender?: (pageData: unknown) => Promise<string>;
    }
  ): Promise<PDFParseResult>;

  export default pdfParse;
}
