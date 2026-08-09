import { generateText } from "@/lib/ai";
import { type ParsedResume, normalizeGeminiResume } from "@/lib/resume";

export class ResumeParsingError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = "RESUME_PARSE_FAILED", status = 400) {
    super(message);
    this.name = "ResumeParsingError";
    this.code = code;
    this.status = status;
  }
}

export async function extractTextFromResume(params: {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
}): Promise<string> {
  const { buffer, mimeType, fileName } = params;

  if (
    mimeType === "application/pdf" ||
    fileName.toLowerCase().endsWith(".pdf")
  ) {
    const pdfParse = (await import("pdf-parse")).default;
    const result = await pdfParse(buffer);
    const text = (result.text ?? "").trim();

    if (!text) {
      throw new ResumeParsingError("No extractable text was found in the PDF.");
    }

    return text;
  }

  if (
    mimeType === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mimeType === "application/msword" ||
    fileName.toLowerCase().endsWith(".docx") ||
    fileName.toLowerCase().endsWith(".doc")
  ) {
    const mammoth = (await import("mammoth")).default;
    const result = await mammoth.extractRawText({ buffer });
    const text = (result.value ?? "").trim();

    if (!text) {
      throw new ResumeParsingError("No extractable text was found in the document.");
    }

    return text;
  }

  if (mimeType === "text/plain" || fileName.toLowerCase().endsWith(".txt")) {
    const text = buffer.toString("utf8").trim();
    if (!text) {
      throw new ResumeParsingError("The text file is empty.");
    }
    return text;
  }

  throw new ResumeParsingError(
    "Unsupported file type. Upload a PDF, Word document, or plain text resume."
  );
}

const RESUME_PROMPT = [
  "You are a resume parser. Extract the resume into structured JSON only.",
  "Return the following top-level keys: profile, summary, skills, experience, education, projects, certifications, links, otherDetails.",
  "profile must include fullName, email, phone, location, headline, website.",
  "experience items must include companyName, jobTitle, duration, responsibilities.",
  "education items must include institution, degree, duration, details.",
  "projects items must include name, description, technologies, links.",
  "Use arrays for list fields and strings for single-value fields.",
  "Do not wrap the result in markdown fences.",
  "If a field is missing from the resume, return an empty string or empty array.",
  "The resume text is below.",
  "---RESUME---",
].join(" ");

export async function parseResumeWithOllama(params: {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
}): Promise<ParsedResume> {
  const text = await extractTextFromResume(params);
  const raw = await generateText(`${RESUME_PROMPT}\n\n${text}`, {
    temperature: 0.2,
  });

  try {
    return normalizeGeminiResume(raw);
  } catch {
    throw new ResumeParsingError("The local AI returned a resume summary we could not parse.");
  }
}
