import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

// Demo için kısa itiraz süresi: 5 dakika. Gerçek kullanımda 30 dk+ önerilir.
export default buildModule("ProofOfVibeModule", (m) => {
  const challengeWindow = m.getParameter("challengeWindow", 300n);
  const pov = m.contract("ProofOfVibe", [challengeWindow]);
  return { pov };
});
