import { knowsWallet, signingToken } from "./signing-wallet";

const address = `G${"A".repeat(55)}`;
const wallet = { type: "wallet", chainType: "stellar", address };
const email = { type: "email", address: "a@example.com" };

describe("knowsWallet", () => {
  it("finds the wallet among the user's linked accounts", () => {
    expect(knowsWallet({ linkedAccounts: [email, wallet] }, address)).toBe(true);
  });

  it("does not know it without a user, before it is created or with another address", () => {
    expect(knowsWallet(null, address)).toBe(false);
    expect(knowsWallet({ linkedAccounts: [email] }, address)).toBe(false);
    expect(knowsWallet({ linkedAccounts: [wallet] }, `G${"B".repeat(55)}`)).toBe(false);
    expect(knowsWallet({ linkedAccounts: [{ ...wallet, type: "email" }] }, address)).toBe(false);
  });
});

describe("signingToken", () => {
  function setUp(known: boolean) {
    const calls: string[] = [];
    let hasWallet = known;
    const token = signingToken({
      getToken: () => {
        calls.push("token");
        return Promise.resolve("tok");
      },
      hasWallet: () => hasWallet,
      refreshUser: () => {
        calls.push("refresh");
        hasWallet = true;
        return Promise.resolve({});
      },
    });
    return { calls, token };
  }

  it("reads the user again before the first call of a first login, and only then", async () => {
    const { calls, token } = setUp(false);

    await expect(token()).resolves.toBe("tok");
    await token();
    expect(calls).toEqual(["refresh", "token", "token"]);
  });

  it("reads nothing again when the browser already knows the wallet", async () => {
    const { calls, token } = setUp(true);

    await token();
    expect(calls).toEqual(["token"]);
  });

  it("goes on when the user cannot be read", async () => {
    const token = signingToken({
      getToken: () => Promise.resolve("tok"),
      hasWallet: () => false,
      refreshUser: () => Promise.reject(new Error("offline")),
    });

    await expect(token()).resolves.toBe("tok");
  });
});
