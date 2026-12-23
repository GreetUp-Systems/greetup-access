/** What Privy's browser keeps of the signed-in user: the accounts linked to them, wallets included. */
interface PrivyUser {
  linkedAccounts: readonly { type: string }[];
}

/** Whether the user this browser holds already has the wallet, which signRawHash looks up there. */
export function knowsWallet(user: PrivyUser | null, address: string): boolean {
  return (
    user?.linkedAccounts.some(
      (account) => account.type === "wallet" && "address" in account && account.address === address,
    ) ?? false
  );
}

/**
 * The access token for a run that ends in a signature. On a first login the API creates the wallet
 * after Privy gave this browser the user, so the user is read again before anything is prepared:
 * without it, signRawHash answers "Wallet not found" until the page is reloaded. A read that fails
 * does not stop the run, which then ends in the signature's own error.
 */
export function signingToken(options: {
  getToken: () => Promise<string>;
  hasWallet: () => boolean;
  refreshUser: () => Promise<unknown>;
}): () => Promise<string> {
  return async () => {
    if (!options.hasWallet()) {
      await options.refreshUser().catch(() => undefined);
    }
    return options.getToken();
  };
}
