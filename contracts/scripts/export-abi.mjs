// Kontrat ABI'sini frontend'e kopyalar: npm run abi
import { readFileSync, writeFileSync } from "node:fs";
const art = JSON.parse(readFileSync("artifacts/contracts/ProofOfVibe.sol/ProofOfVibe.json", "utf8"));
writeFileSync(
  "../app/lib/abi.ts",
  `// Otomatik üretildi: contracts/ içinde "npm run abi". Elle düzenlemeyin.\nexport const povAbi = ${JSON.stringify(art.abi, null, 2)} as const;\n`,
);
console.log("ABI -> app/lib/abi.ts");
