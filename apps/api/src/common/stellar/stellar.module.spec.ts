import { type ApiConfig } from "@access/config";
import { Test } from "@nestjs/testing";
import { Keypair } from "@stellar/stellar-sdk";

import { StellarHorizonGateway } from "./stellar.gateway";
import { StellarModule } from "./stellar.module";
import { STELLAR_GATEWAY } from "./stellar.types";

describe("StellarModule", () => {
  it("fails closed instead of loading the local signer in production", async () => {
    await expect(
      Test.createTestingModule({
        imports: [
          StellarModule.forRoot({
            appEnv: "production",
            stellarSponsorSecretKey: undefined,
          } as ApiConfig),
        ],
      }).compile(),
    ).rejects.toThrow("local Stellar signer is disabled in production");
  });

  it("loads the Testnet signer in Staging (D-32)", async () => {
    const sponsor = Keypair.random();
    const module = await Test.createTestingModule({
      imports: [
        StellarModule.forRoot({
          appEnv: "staging",
          stellarHorizonUrl: "https://horizon-testnet.stellar.org",
          stellarAssetCode: "USDB",
          stellarAssetIssuer: Keypair.random().publicKey(),
          stellarUsdcAssetIssuer: Keypair.random().publicKey(),
          stellarSponsorPublicKey: sponsor.publicKey(),
          stellarSponsorSecretKey: sponsor.secret(),
        } as ApiConfig),
      ],
    }).compile();

    expect(module.get(STELLAR_GATEWAY)).toBeInstanceOf(StellarHorizonGateway);
  });
});
