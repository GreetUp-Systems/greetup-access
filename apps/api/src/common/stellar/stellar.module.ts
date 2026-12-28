import { type ApiConfig } from "@access/config";
import { DynamicModule, Global, Module } from "@nestjs/common";

import { StellarHorizonPaymentGateway } from "./stellar-payment.gateway";
import { STELLAR_PAYMENT_GATEWAY } from "./stellar-payment.types";
import { StellarHorizonGateway } from "./stellar.gateway";
import { STELLAR_ACTIVATION_CONFIG, STELLAR_GATEWAY } from "./stellar.types";

@Global()
@Module({})
export class StellarModule {
  static forRoot(config: ApiConfig): DynamicModule {
    return {
      module: StellarModule,
      providers: [
        {
          provide: STELLAR_GATEWAY,
          useFactory: () => {
            if (config.appEnv === "production" || config.stellarSponsorSecretKey === undefined) {
              throw new Error("The local Stellar signer is disabled in production.");
            }

            return new StellarHorizonGateway({
              horizonUrl: config.stellarHorizonUrl,
              trustlines: [
                { code: config.stellarAssetCode, issuer: config.stellarAssetIssuer },
                { code: "USDC", issuer: config.stellarUsdcAssetIssuer },
              ],
              sponsorPublicKey: config.stellarSponsorPublicKey,
              sponsorSecretKey: config.stellarSponsorSecretKey,
            });
          },
        },
        {
          provide: STELLAR_PAYMENT_GATEWAY,
          useFactory: () => {
            if (config.appEnv === "production" || config.stellarSponsorSecretKey === undefined) {
              throw new Error("The local Stellar signer is disabled in production.");
            }

            return new StellarHorizonPaymentGateway({
              horizonUrl: config.stellarHorizonUrl,
              asset: { code: config.stellarAssetCode, issuer: config.stellarAssetIssuer },
              // On Testnet BlindPay receives payouts in the USDB issuer (SPEC-011 §3). Pubnet has its
              // own address, set with the step that enables it.
              payoutAddress: config.stellarAssetIssuer,
              sponsorSecretKey: config.stellarSponsorSecretKey,
            });
          },
        },
        {
          provide: STELLAR_ACTIVATION_CONFIG,
          useValue: {
            stellarNetwork: config.stellarNetwork,
          },
        },
      ],
      exports: [STELLAR_GATEWAY, STELLAR_PAYMENT_GATEWAY, STELLAR_ACTIVATION_CONFIG],
    };
  }
}
