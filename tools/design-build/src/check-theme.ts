// Also run by the standalone xds binary with its embedded copy of the checker.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { checkContrast } from "./contrast.ts";
import { deprecationWarnings, readContract, themeModel } from "./theme-contract.ts";
import { checkVariants } from "./variants.ts";

const argv = process.argv.slice(2);
const positional: string[] = [];
let variantsFile: string | undefined;
for (let i = 0; i < argv.length; i++) {
  const arg = argv[i] as string;
  if (arg === "--variants") {
    variantsFile = argv[++i];
    if (!variantsFile) throw new Error("--variants requires a file path");
  } else {
    positional.push(arg);
  }
}

const [directory, file, cliVersion] = positional;
try {
  if (!directory || !file) throw new Error("expected a project directory and a theme file");
  const root = resolve(directory);
  const contract = await readContract(root, cliVersion || undefined);
  const input: unknown = JSON.parse(await readFile(file, "utf8"));
  const model = await themeModel(root, input, contract);
  const failures = checkContrast(model);
  const warnings = deprecationWarnings(input, contract);

  const projectVariants = join(root, "design/variants.json");
  const variantPath = variantsFile ?? (existsSync(projectVariants) ? projectVariants : undefined);
  if (variantPath) {
    const variantInput: unknown = JSON.parse(await readFile(variantPath, "utf8"));
    const { result } = checkVariants(variantInput, model, contract);
    failures.push(...result.failures);
    warnings.push(...result.warnings);
  }

  const ok = failures.length === 0;
  console.log(
    JSON.stringify({
      version: contract.version,
      ok,
      failures,
      ...(warnings.length > 0 ? { warnings } : {}),
    }),
  );
  process.exitCode = ok ? 0 : 1;
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
