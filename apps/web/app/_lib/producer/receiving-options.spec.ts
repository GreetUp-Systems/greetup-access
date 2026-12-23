import {
  annualRevenueOptions,
  fundsSourceOptions,
  monthlyVolumeOptions,
  occupationOptions,
  proofOfAddressOptions,
  wealthSourceOptions,
} from "./receiving-options";

describe("the lists of the Recebimento (SPEC-015 15E)", () => {
  it("offers each answer once, with its own text", () => {
    for (const options of [
      occupationOptions,
      annualRevenueOptions,
      monthlyVolumeOptions,
      fundsSourceOptions,
      wealthSourceOptions,
      proofOfAddressOptions,
    ]) {
      expect(new Set(options.map((option) => option.value)).size).toBe(options.length);
      expect(new Set(options.map((option) => option.label)).size).toBe(options.length);
    }
  });

  it("stops at BlindPay's monthly limit and never offers someone else's money (R15)", () => {
    expect(monthlyVolumeOptions.map((option) => option.value)).toEqual([
      "under_1k",
      "1k_5k",
      "5k_10k",
    ]);
    expect(fundsSourceOptions.map((option) => option.value)).not.toContain("someone_else_funds");
  });
});
