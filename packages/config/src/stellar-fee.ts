/**
 * The most the platform account offers per operation, in stroops (0.01 XLM). It is a ceiling: the
 * network charges only what it takes to enter the ledger, the 100 minimum when there is room. In a
 * full ledger the minimum is left behind and the transaction expires; on 23/12/2026 the Testnet
 * asked for about 4,000 (SPEC-003 §10).
 */
export const STELLAR_MAX_FEE_PER_OPERATION = "100000";
