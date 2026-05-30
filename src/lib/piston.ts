/**
 * Piston API integration for safe code execution.
 * Uses the public emkc.org instance by default (configurable via PISTON_API_URL).
 */

const PISTON_URL =
  process.env.PISTON_API_URL ?? "https://emkc.org/api/v2/piston";

export interface RunResult {
  stdout: string;
  stderr: string;
  code: number;
  output: string;
  language: string;
}

// Map our language labels to Piston language + a sane default version.
const LANGUAGE_MAP: Record<string, { language: string; version: string }> = {
  python: { language: "python", version: "3.10.0" },
  javascript: { language: "javascript", version: "18.15.0" },
  typescript: { language: "typescript", version: "5.0.3" },
  java: { language: "java", version: "15.0.2" },
  cpp: { language: "c++", version: "10.2.0" },
  c: { language: "c", version: "10.2.0" },
  go: { language: "go", version: "1.16.2" },
  csharp: { language: "csharp", version: "6.12.0" },
  php: { language: "php", version: "8.2.3" },
  ruby: { language: "ruby", version: "3.0.1" },
};

export function supportedLanguages(): string[] {
  return Object.keys(LANGUAGE_MAP);
}

export async function runCode(
  language: string,
  code: string,
  stdin = "",
): Promise<RunResult> {
  const mapped = LANGUAGE_MAP[language] ?? LANGUAGE_MAP.python;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  let res: Response;
  try {
    res = await fetch(`${PISTON_URL}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        language: mapped.language,
        version: mapped.version,
        files: [{ content: code }],
        stdin,
        compile_timeout: 10000,
        run_timeout: 5000,
      }),
    });
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Piston error ${res.status}: ${text}`);
  }

  const data = (await res.json()) as {
    run: { stdout: string; stderr: string; code: number; output: string };
    compile?: { stderr: string; output: string };
    language: string;
  };

  const compileErr = data.compile?.stderr ?? "";
  return {
    stdout: data.run.stdout ?? "",
    stderr: (compileErr ? compileErr + "\n" : "") + (data.run.stderr ?? ""),
    code: data.run.code ?? 0,
    output: data.run.output ?? "",
    language: data.language,
  };
}
